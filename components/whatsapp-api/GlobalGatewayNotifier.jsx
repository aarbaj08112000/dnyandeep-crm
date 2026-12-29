'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';

function normalizePhone(val) {
  return String(val || '').replace(/[^0-9]/g, '');
}

export default function GlobalGatewayNotifier() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, permissions } = useApp();
  const contactsCacheRef = useRef({ map: new Map(), fetchedAt: 0 });

  const isAdmin = user?.role === 'admin' || (user?.role || '').toLowerCase().replace(/\s+/g, '_') === 'super_admin';
  const hasGatewayAccess =
    Boolean(user) &&
    (isAdmin ||
      (Array.isArray(permissions) &&
        permissions.some((p) => (p.menu_path === '/whatsapp-web-api' || p.path === '/whatsapp-web-api' || p.href === '/whatsapp-web-api') && p.can_view)));

  useEffect(() => {
    if (!hasGatewayAccess || pathname === '/whatsapp-web-api') {
      return;
    }

    const loadContactsMap = async () => {
      const now = Date.now();
      if (contactsCacheRef.current.fetchedAt > 0 && now - contactsCacheRef.current.fetchedAt < 300000) {
        return contactsCacheRef.current.map;
      }
      try {
        const res = await fetch('/api/whatsapp/contacts', { cache: 'no-store' });
        if (!res.ok) return contactsCacheRef.current.map;
        const contactsJson = await res.json();
        const crmContacts = Array.isArray(contactsJson) ? contactsJson : (contactsJson?.contacts || []);
        const byPhone = new Map();
        for (const c of crmContacts) {
          const k = normalizePhone(c.phone).slice(-10);
          if (k) byPhone.set(k, c);
        }
        contactsCacheRef.current = { map: byPhone, fetchedAt: now };
        return byPhone;
      } catch {
        return contactsCacheRef.current.map;
      }
    };

    const es = new EventSource('/api/whatsapp-gateway/events');

    const handleMessageEvent = async (d) => {
      if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
        return;
      }
      if (!d || d.direction !== 'in') return;
      const evJid = d.jid || d.chat_jid || d.remoteJid || '';
      const byPhone = await loadContactsMap();
      const pNorm = normalizePhone(evJid.split('@')[0]).slice(-10);
      const contact = pNorm ? byPhone.get(pNorm) : null;
      const title = contact?.name || contact?.phone || (evJid ? evJid.split('@')[0] : 'New WhatsApp Message');

      const n = new Notification(title, {
        body: d.text ?? d.body ?? `[${d.messageType || 'media'}]`,
        tag: `wa-${contact?.id || evJid || d.mid || d.id || Date.now()}`,
      });
      n.onclick = () => {
        window.focus();
        router.push('/whatsapp-web-api');
        n.close();
      };
    };

    es.onmessage = async (evt) => {
      try {
        const ev = JSON.parse(evt.data);
        if (ev?.type === 'message.new' && ev.data) {
          await handleMessageEvent(ev.data);
        }
      } catch {
        // ignore malformed SSE payloads
      }
    };

    es.addEventListener('message.new', async (evt) => {
      try {
        const parsed = JSON.parse(evt.data);
        await handleMessageEvent(parsed?.data ?? parsed);
      } catch {
        // ignore malformed SSE payloads
      }
    });

    return () => {
      es.close();
    };
  }, [hasGatewayAccess, pathname, router]);

  return null;
}
