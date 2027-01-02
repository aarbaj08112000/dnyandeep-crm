'use client';

import React, { useEffect, useState } from 'react';
import { useCalling } from '@/context/CallingContext';
import { Phone, PhoneOff, Mic, MicOff, X, Minimize2, Loader2, PhoneIncoming, PhoneCall, UserPlus } from 'lucide-react';

export default function CallDialer() {
  const { 
    callState, 
    dialerVisible, 
    dialerMinimized, 
    currentNumber, 
    currentCallerName,
    callDuration, 
    isMuted,
    poolDevices,
    activeMobileDeviceId,
    addCallToActive,
    setDialerVisible, 
    setDialerMinimized, 
    hangUp, 
    acceptCall,
    rejectCall,
    toggleMute 
  } = useCalling();

  const [addCallOpen, setAddCallOpen] = useState(false);
  const [selectedPoolId, setSelectedPoolId] = useState('');
  const [customAddNumber, setCustomAddNumber] = useState('');
  const [userFallbacks, setUserFallbacks] = useState({});

  const availableContacts = (poolDevices || [])
    .filter((d) => d.deviceId !== activeMobileDeviceId)
    .map((d) => {
      const fb = userFallbacks[String(d.userId)] || {};
      return {
        ...d,
        userName: d.userName || fb.name || d.deviceName,
        phoneNumber: d.phoneNumber || fb.mobile || '',
      };
    });

  useEffect(() => {
    if (!addCallOpen || !poolDevices?.length) return;
    const ids = poolDevices.map((d) => d.userId).filter(Boolean).join(',');
    if (!ids) return;
    fetch(`/api/mobile-bridge/lookup?userIds=${encodeURIComponent(ids)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.users) setUserFallbacks(d.users);
      })
      .catch(() => {});
  }, [addCallOpen, poolDevices]);

  const pickedContact = availableContacts.find((d) => d.deviceId === selectedPoolId);

  const handleAddCall = () => {
    const num = pickedContact?.phoneNumber ? pickedContact.phoneNumber : customAddNumber;
    const label = pickedContact
      ? `${pickedContact.userName || pickedContact.deviceName} (${num})`
      : customAddNumber;
    if (addCallToActive(num, label)) {
      setAddCallOpen(false);
      setCustomAddNumber('');
    }
  };

  if (!dialerVisible) return null;

  if (dialerMinimized) {
    return (
      <div className="fixed bottom-6 right-6 bg-indigo-600 text-white rounded-full p-4 shadow-xl cursor-pointer hover:bg-indigo-700 transition-colors z-50 flex items-center gap-3 animate-bounce"
           onClick={() => setDialerMinimized(false)}>
        {callState === 'ringing' || callState === 'incoming' ? <Loader2 className="w-5 h-5 animate-spin" /> : <Phone className="w-5 h-5" />}
        <span className="font-semibold">
          {callState === 'connected' ? callDuration : callState === 'incoming' ? 'Incoming...' : 'Calling...'}
        </span>
      </div>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 bg-white dark:bg-slate-900 border border-gray-200 rounded-2xl shadow-2xl w-80 z-50 overflow-hidden">
      {/* Header */}
      <div className="bg-indigo-600 text-white px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Phone className="w-4 h-4" />
          <span className="font-semibold text-sm">CRM Dialer</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setDialerMinimized(true)} className="hover:bg-white dark:bg-slate-900/20 p-1 rounded transition-colors">
            <Minimize2 className="w-4 h-4" />
          </button>
          <button onClick={() => setDialerVisible(false)} className="hover:bg-white dark:bg-slate-900/20 p-1 rounded transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-6 flex flex-col items-center">
        {currentCallerName && (
          <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 text-center mb-1">
            {currentCallerName}
          </p>
        )}
        <h3 className="text-xl font-bold text-gray-800 dark:text-slate-100 mb-1">{currentNumber || 'No Number'}</h3>
        
        <div className="text-gray-500 mb-6 flex items-center gap-2">
          {callState === 'idle' && <span>Ready</span>}
          {callState === 'ringing' && <><Loader2 className="w-4 h-4 animate-spin text-indigo-500" /> <span>Calling...</span></>}
          {callState === 'incoming' && <><PhoneIncoming className="w-4 h-4 text-emerald-500 animate-pulse" /> <span className="text-emerald-600 font-bold">Incoming Call...</span></>}
          {callState === 'connected' && <span className="text-green-600 font-semibold">{callDuration}</span>}
        </div>

        {/* Controls */}
        {callState === 'incoming' ? (
          <div className="flex items-center gap-6">
            <button 
              onClick={acceptCall}
              className="p-4 rounded-full transition-all bg-emerald-500 text-white hover:bg-emerald-600 shadow-lg shadow-emerald-200 hover:scale-110"
            >
              <PhoneCall className="w-6 h-6" />
            </button>
            <button 
              onClick={rejectCall}
              className="p-4 rounded-full transition-all bg-red-500 text-white hover:bg-red-600 shadow-lg shadow-red-200 hover:scale-110"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-5">
            <button 
              onClick={toggleMute}
              disabled={callState !== 'connected'}
              title={isMuted ? 'Unmute' : 'Mute'}
              className={`p-4 rounded-full transition-colors ${
                callState !== 'connected' ? 'bg-gray-100 text-gray-400' : 
                isMuted ? 'bg-amber-100 text-amber-600' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>

            {activeMobileDeviceId && (
              <button
                onClick={() => setAddCallOpen((v) => !v)}
                disabled={callState !== 'connected'}
                title="Add Connected Number to Call"
                className={`p-4 rounded-full transition-colors ${
                  callState !== 'connected'
                    ? 'bg-gray-100 text-gray-400'
                    : addCallOpen
                      ? 'bg-indigo-100 text-indigo-600'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <UserPlus className="w-6 h-6" />
              </button>
            )}

            <button 
              onClick={hangUp}
              disabled={callState === 'idle'}
              title="Hang Up"
              className={`p-4 rounded-full transition-colors ${
                callState === 'idle' ? 'bg-gray-100 text-gray-400' : 'bg-red-500 text-white hover:bg-red-600 shadow-md shadow-red-200'
              }`}
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </div>
        )}

        {addCallOpen && callState === 'connected' && activeMobileDeviceId && (
          <div className="mt-4 w-full pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Add Connected CRM Number to Call
            </p>
            <select
              value={selectedPoolId}
              onChange={(e) => setSelectedPoolId(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="">-- Select CRM Connected Number ({availableContacts.length} online) --</option>
              {availableContacts.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.userName || d.deviceName} — {d.phoneNumber || 'No SIM #'} ({d.callState})
                </option>
              ))}
            </select>
            {(!selectedPoolId || !pickedContact?.phoneNumber) && (
              <input
                type="text"
                value={customAddNumber}
                onChange={(e) => setCustomAddNumber(e.target.value)}
                placeholder="Enter 10-digit number..."
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
              />
            )}
            <button
              type="button"
              onClick={handleAddCall}
              className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
            >
              Add to Call
            </button>
            <p className="text-[10px] text-slate-400 text-center">
              Customer goes on hold while dialing — tap Merge on phone once answered.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
