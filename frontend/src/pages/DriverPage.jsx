import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Truck, MapPin, Navigation, Clock, ChevronLeft, Zap, CheckCircle,
  AlertTriangle, RefreshCw, User, Phone, Mail, BadgeCheck,
  RouteIcon, Activity, LogOut, Shield, Edit2, Check, X, FileText
} from 'lucide-react';
import Navbar from '../components/Navbar';
import LocationSearch from '../components/LocationSearch';
import {
  updateAmbulanceLocation, getAmbulances, getAmbulanceById,
  updateAmbulanceStatus, clearAmbulanceDestination, createAmbulance
} from '../services/api';
import { socketService } from '../services/socket';
import { useTripContext } from '../context/TripContext';
import { useAuth } from '../context/AuthContext';

const STATUS_CONFIG = {
  ACTIVE: { bg: 'bg-emerald-500', light: 'bg-emerald-50 border-emerald-200 text-emerald-700', dot: 'bg-emerald-500', label: 'En Route' },
  BUSY:   { bg: 'bg-blue-500',   light: 'bg-blue-50   border-blue-200   text-blue-700',   dot: 'bg-blue-500',   label: 'On Duty'  },
  IDLE:   { bg: 'bg-gray-400',   light: 'bg-gray-50   border-gray-200   text-gray-500',   dot: 'bg-gray-400',   label: 'Available'},
};

function StatusPill({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.IDLE;
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${cfg.light}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} ${status === 'ACTIVE' ? 'animate-pulse' : ''}`} />
      {cfg.label}
    </span>
  );
}

function InfoRow({ icon, label, value }) {
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-gray-100 last:border-0">
      <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center flex-shrink-0 text-slate-500">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{label}</p>
        <p className="text-[14px] font-bold text-slate-800 font-inter truncate">{value || '—'}</p>
      </div>
    </div>
  );
}

export default function DriverPage() {
  const navigate = useNavigate();
  const tripCtx = useTripContext();
  const { user, logout } = useAuth();

  const [ambId, setAmbId]       = useState('');
  const [ambData, setAmbData]   = useState(null);
  const [ambLoading, setAmbLoading] = useState(true);

  // Profile Edit State
  const [isEditing, setIsEditing] = useState(false);
  const [mobile, setMobile] = useState('');
  const [dl, setDl] = useState('');

  // Location update
  const [location, setLocation] = useState(null);
  const [updateMsg, setUpdateMsg] = useState('');
  const [updating, setUpdating] = useState(false);

  // Load Profile from Local Storage
  useEffect(() => {
    if (user?.email) {
      const savedMobile = localStorage.getItem(`driver_mobile_${user.email}`);
      const savedDl = localStorage.getItem(`driver_dl_${user.email}`);
      if (savedMobile) setMobile(savedMobile);
      if (savedDl) setDl(savedDl);
    }
  }, [user]);

  function saveProfile() {
    if (user?.email) {
      localStorage.setItem(`driver_mobile_${user.email}`, mobile);
      localStorage.setItem(`driver_dl_${user.email}`, dl);
    }
    setIsEditing(false);
  }

  // ── On mount: fetch fleet and auto-assign this driver's ambulance ──
  useEffect(() => {
    async function initDriver() {
      try {
        const res = await getAmbulances();
        const list = res.data || [];
        if (user?.name) {
          const myAmb = list.find(a => a.driver_name === user.name);
          if (myAmb) {
            setAmbId(String(myAmb.id));
            await fetchAmbulance(myAmb.id);
            return;
          }
        }
        setAmbLoading(false);
      } catch {
        setAmbLoading(false);
      }
    }
    initDriver();
  }, []);

  // ── Socket: update if route is assigned to this ambulance ──
  useEffect(() => {
    const socket = socketService.connect();
    const onStatus = (data) => {
      if (ambId && String(data.ambulance_id) === ambId) fetchAmbulance(ambId);
    };
    const onRoute = (data) => {
      if (ambId && String(data.ambulance_id) === ambId) fetchAmbulance(ambId);
    };
    socket.on('ambulance_status_changed', onStatus);
    socket.on('route_updated', onRoute);
    socket.emit('subscribe_all');
    return () => {
      socket.off('ambulance_status_changed', onStatus);
      socket.off('route_updated', onRoute);
    };
  }, [ambId]);

  async function fetchAmbulance(id) {
    if (!id) return;
    setAmbLoading(true);
    try {
      const res = await getAmbulanceById(id);
      if (res.success && res.data) setAmbData(res.data);
    } catch {
      setAmbData(null);
    } finally {
      setAmbLoading(false);
    }
  }

  useEffect(() => {
    if (tripCtx.notification?.type === 'arrived' || tripCtx.trip?.status === 'active') {
      if (ambId) fetchAmbulance(ambId);
    }
  }, [tripCtx.notification, tripCtx.trip?.status]);

  async function handleLocationUpdate(e) {
    e.preventDefault();
    if (!location) return;
    setUpdating(true);
    setUpdateMsg('');
    try {
      let id = ambId;
      if (!id) {
        const res = await createAmbulance({ driver_name: user?.name || 'Driver', latitude: location.lat, longitude: location.lng });
        if (res.success && res.data) {
          id = String(res.data.id);
          setAmbId(id);
        }
      } else {
        await updateAmbulanceLocation(id, location.lat, location.lng);
      }
      setUpdateMsg('✓ Location updated successfully');
      setLocation(null);
      fetchAmbulance(id);
    } catch (err) {
      setUpdateMsg('✗ ' + (err.message || 'Failed to update location'));
    } finally {
      setUpdating(false);
    }
  }

  async function handleEndTrip() {
    if (!ambData) return;
    try {
      await clearAmbulanceDestination(ambData.id);
      tripCtx.clearTrip?.();
      fetchAmbulance(ambData.id);
    } catch {}
  }

  const trip = tripCtx.trip;
  const hasActiveTrip = trip?.status === 'active';
  const arrivedNotif  = tripCtx.notification?.type === 'arrived';

  const progress = hasActiveTrip ? Math.round(trip.progress || 0) : 0;
  const routeInfo = trip?.routeState;

  return (
    <div className="min-h-screen font-inter bg-black flex flex-col relative overflow-x-hidden">
      
      {/* ── Impressive Background ── */}
      <div className="fixed inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900" />
        <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(circle at 15% 50%, #4f46e5 0%, transparent 50%), radial-gradient(circle at 85% 30%, #0ea5e9 0%, transparent 50%)' }} />
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10" />
      </div>

      <div className="relative z-10 flex-1 flex flex-col">
        {/* ── Header ── */}
        <div className="w-full bg-white/5 backdrop-blur-md border-b border-white/10 shadow-2xl">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-5">
            <div className="flex items-center justify-between mb-6">
              <button onClick={() => navigate('/')} className="flex items-center gap-1.5 text-blue-200 hover:text-white text-[12px] font-bold transition-colors uppercase tracking-widest bg-white/5 px-3 py-1.5 rounded-full border border-white/10">
                <ChevronLeft size={14} /> Dashboard
              </button>
              <button onClick={() => { logout(); navigate('/login'); }} className="flex items-center gap-1.5 text-red-300 hover:text-red-200 text-[12px] font-bold transition-colors uppercase tracking-widest bg-red-500/10 hover:bg-red-500/20 px-3 py-1.5 rounded-full border border-red-500/20">
                <LogOut size={13} /> Sign Out
              </button>
            </div>

            <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
              {/* Avatar */}
              <div className="relative">
                <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white font-black text-4xl shadow-2xl shadow-blue-500/40 border-4 border-white/10">
                  {(user?.name || 'D').charAt(0).toUpperCase()}
                </div>
                <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-emerald-500 rounded-full border-4 border-slate-900 flex items-center justify-center text-white shadow-lg">
                  <CheckCircle size={14} />
                </div>
              </div>
              
              <div className="flex-1 text-center md:text-left min-w-0">
                <div className="inline-block px-3 py-1 bg-white/10 border border-white/20 rounded-full text-blue-200 text-[10px] font-black uppercase tracking-widest mb-2">Ambulance Pilot</div>
                <h1 className="text-white font-black text-4xl leading-tight truncate">{user?.name || 'Driver'}</h1>
                <p className="text-blue-200 text-sm font-medium mt-1">{user?.email || ''}</p>
                
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mt-4">
                  {ambData ? (
                    <>
                      <StatusPill status={ambData.status} />
                      <span className="px-3 py-1 bg-white/10 border border-white/20 rounded-full text-white text-[12px] font-bold shadow-inner flex items-center gap-1.5">
                        <Truck size={12} className="text-blue-300" />
                        Unit #{ambData.id}
                      </span>
                    </>
                  ) : (
                    <span className="px-4 py-1.5 bg-amber-500/20 border border-amber-500/30 rounded-full text-amber-300 text-[12px] font-bold shadow-inner">
                      {ambLoading ? 'Initializing Vehicle...' : 'No vehicle assigned'}
                    </span>
                  )}
                </div>
              </div>
              
              <button
                onClick={() => navigate('/map')}
                className="mt-4 md:mt-0 flex-shrink-0 flex items-center gap-2 px-6 py-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-[14px] transition-all shadow-xl shadow-blue-500/30 transform hover:-translate-y-1"
              >
                <Navigation size={18} /> Enter Navigation
              </button>
            </div>
          </div>
        </div>

        {/* ── Content ── */}
        <div className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-8 flex flex-col gap-6">

          {/* ── Trip Arrived Banner ── */}
          {arrivedNotif && (
            <div className="rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-6 border border-emerald-400/30" style={{ background: 'linear-gradient(135deg,#059669,#047857)' }}>
              <div className="flex items-center gap-5">
                <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center text-4xl shadow-inner">✅</div>
                <div>
                  <p className="text-emerald-200 text-xs font-black uppercase tracking-widest mb-1">Mission Accomplished</p>
                  <p className="text-white font-black text-2xl">{tripCtx.notification.ambName} has Arrived</p>
                  <p className="text-emerald-100 text-sm font-medium mt-1">Successfully reached: {tripCtx.notification.dstName}</p>
                </div>
              </div>
              <button onClick={() => tripCtx.dismissNotification()} className="w-12 h-12 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors shadow-lg">✕</button>
            </div>
          )}

          {/* ── Active Trip Card ── */}
          {hasActiveTrip && (
            <div className="bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-3xl p-4 sm:p-8 shadow-2xl">
              <div className="flex flex-col md:flex-row items-start justify-between gap-6 mb-8">
                <div className="flex items-center gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-red-500 flex items-center justify-center text-3xl shadow-[0_0_30px_rgba(239,68,68,0.5)] animate-pulse">🚑</div>
                  <div>
                    <p className="text-red-400 text-[11px] font-black uppercase tracking-widest mb-1 flex items-center gap-1.5"><Activity size={12} /> Priority 1 Active Mission</p>
                    <p className="text-white font-black text-3xl leading-tight">{trip.ambName}</p>
                  </div>
                </div>
                <button onClick={() => navigate('/map')} className="w-full md:w-auto flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-[14px] transition-colors shadow-lg shadow-emerald-500/30">
                  <Navigation size={16} /> Live Tracking
                </button>
              </div>

              {/* Route Details */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4">
                  <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1.5 flex items-center gap-1"><MapPin size={10} /> Origin</p>
                  <p className="text-white font-bold text-[15px] truncate">{trip.srcName || '—'}</p>
                </div>
                <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4">
                  <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1.5 flex items-center gap-1"><RouteIcon size={10} /> Destination</p>
                  <p className="text-white font-bold text-[15px] truncate">{trip.dstName || '—'}</p>
                </div>
                {routeInfo?.distKm && (
                  <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4">
                    <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1.5 flex items-center gap-1"><Navigation size={10} /> Distance</p>
                    <p className="text-white font-bold text-[15px]">{routeInfo.distKm} km</p>
                  </div>
                )}
                {routeInfo?.durMin && (
                  <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4">
                    <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1.5 flex items-center gap-1"><Clock size={10} /> ETA</p>
                    <p className="text-white font-bold text-[15px]">~{routeInfo.durMin} min</p>
                  </div>
                )}
              </div>

              {/* Progress */}
              <div className="mb-6">
                <div className="flex justify-between text-sm font-bold text-slate-300 mb-2">
                  <span className="uppercase tracking-widest text-[10px]">Route Progress</span>
                  <span className="text-emerald-400">{progress}%</span>
                </div>
                <div className="h-4 bg-slate-800 rounded-full overflow-hidden border border-slate-700 shadow-inner">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500 shadow-[0_0_15px_rgba(52,211,153,0.5)] relative"
                    style={{ width: `${progress}%` }}
                  >
                    <div className="absolute inset-0 bg-white/20 w-full h-full animate-[pulse_2s_linear_infinite]" />
                  </div>
                </div>
              </div>

              {/* Reroute alert */}
              {routeInfo?.rerouted && (
                <div className="mt-4 flex items-center gap-3 px-4 py-3 bg-orange-500/10 border border-orange-500/30 rounded-xl">
                  <div className="w-8 h-8 rounded-full bg-orange-500/20 flex items-center justify-center text-orange-400 flex-shrink-0"><AlertTriangle size={14} /></div>
                  <p className="text-xs text-orange-200 font-bold">
                    {routeInfo.rerouteMsg || 'Alternative route active — bypassing incident zone.'}
                  </p>
                </div>
              )}

              <button
                onClick={handleEndTrip}
                className="mt-6 w-full py-4 rounded-2xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 font-black text-[14px] uppercase tracking-widest transition-all"
              >
                Conclude Mission & Set Available
              </button>
            </div>
          )}

          {/* ── No Trip: show route info if dispatched via ambData ── */}
          {!hasActiveTrip && ambData?.destination && (
            <div className="bg-slate-900/80 backdrop-blur-xl border border-blue-500/30 rounded-3xl p-4 sm:p-8 shadow-2xl">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-14 h-14 rounded-2xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-2xl">🗺️</div>
                <div>
                  <p className="text-blue-300 text-[10px] font-black uppercase tracking-widest mb-1">Pre-Assigned Route</p>
                  <p className="text-white font-black text-2xl">Awaiting Departure</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4">
                  <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">Destination</p>
                  <p className="text-white font-bold text-[15px] truncate">{ambData.destination}</p>
                </div>
                <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4">
                  <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">Status</p>
                  <p className="text-white font-bold text-[15px]">{ambData.status}</p>
                </div>
              </div>
              <button onClick={() => navigate('/map')} className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-[14px] transition-colors shadow-lg">
                <Navigation size={16} /> Open Map to Begin
              </button>
            </div>
          )}

          <div className="grid lg:grid-cols-2 gap-6 items-stretch flex-1">

            {/* ── Driver Profile ── */}
            <div className="bg-white rounded-3xl shadow-xl overflow-hidden flex flex-col border-4 border-white/5">
              <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center">
                    <User size={18} className="text-indigo-600" />
                  </div>
                  <div>
                    <h2 className="font-black text-slate-800 text-[16px] uppercase tracking-wide">Pilot Profile</h2>
                    <p className="text-slate-500 text-[11px] font-medium">Identity & Credentials</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsEditing(!isEditing)} 
                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${isEditing ? 'bg-red-100 text-red-600' : 'bg-slate-200 hover:bg-slate-300 text-slate-600'}`}
                >
                  {isEditing ? <X size={16} /> : <Edit2 size={16} />}
                </button>
              </div>
              
              <div className="p-4 sm:p-6 flex-1 bg-white">
                {isEditing ? (
                  <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
                    <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 mb-4">
                      <p className="text-xs font-bold text-indigo-700 uppercase tracking-widest flex items-center gap-1.5 mb-1"><Edit2 size={12}/> Edit Details</p>
                      <p className="text-[11px] text-indigo-500 font-medium">Update your contact and licensing information.</p>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5">Mobile Number</label>
                      <input 
                        type="tel" 
                        value={mobile} 
                        onChange={e => setMobile(e.target.value)} 
                        placeholder="+91 9876543210"
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-bold focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition-all"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5">Driving License (DL)</label>
                      <input 
                        type="text" 
                        value={dl} 
                        onChange={e => setDl(e.target.value)} 
                        placeholder="e.g. KA-01-20230001234"
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-bold focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition-all uppercase"
                      />
                    </div>
                    <button 
                      onClick={saveProfile}
                      className="mt-4 w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm transition-colors flex items-center justify-center gap-2 shadow-lg shadow-indigo-200"
                    >
                      <Check size={16} /> Save Changes
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col h-full animate-in fade-in">
                    <div className="space-y-1 flex-1">
                      <InfoRow icon={<User size={16} />}      label="Full Name"    value={user?.name} />
                      <InfoRow icon={<Mail size={16} />}       label="Email"        value={user?.email} />
                      <InfoRow icon={<Phone size={16} />}      label="Mobile No."   value={mobile || <span className="text-slate-300 italic font-normal">Not provided</span>} />
                      <InfoRow icon={<FileText size={16} />}   label="License (DL)" value={dl || <span className="text-slate-300 italic font-normal">Not provided</span>} />
                      <InfoRow icon={<Shield size={16} />}     label="Role"         value="Ambulance Driver" />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ── Update Location / Vehicle Data ── */}
            <div className="flex flex-col gap-6">
              
              {/* Location Update */}
              <div className="bg-white rounded-3xl shadow-xl border-4 border-white/5 flex-1 flex flex-col overflow-visible">
                <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 flex items-center gap-3 bg-slate-50/50 rounded-t-[22px]">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                    <MapPin size={18} className="text-emerald-600" />
                  </div>
                  <div>
                    <h2 className="font-black text-slate-800 text-[16px] uppercase tracking-wide">Position Update</h2>
                    <p className="text-slate-500 text-[11px] font-medium">Broadcast current location to dispatch</p>
                  </div>
                </div>
                <div className="p-4 sm:p-6 flex-1 flex flex-col justify-center">
                  <form onSubmit={handleLocationUpdate} className="flex flex-col gap-4">
                    <div className="relative">
                      <LocationSearch
                        label="Search Current Location"
                        value={location}
                        onChange={setLocation}
                        placeholder="Enter landmark or street..."
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={updating || !location}
                      className="py-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:bg-slate-300 text-white font-black text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-200 mt-2"
                    >
                      {updating ? (
                        <><span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Transmitting...</>
                      ) : (
                        <><Zap size={16} /> Broadcast Position</>
                      )}
                    </button>
                    {updateMsg && (
                      <div className={`mt-2 p-3 rounded-xl border flex items-center justify-center text-sm font-bold ${updateMsg.startsWith('✓') ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                        {updateMsg}
                      </div>
                    )}
                  </form>
                </div>
              </div>

              {/* ── Vehicle Info Card ── */}
              {ambData && (
                <div className="bg-slate-800 rounded-3xl shadow-xl overflow-hidden border border-slate-700 p-1 flex-shrink-0">
                  <div className="bg-slate-900 rounded-[22px] overflow-hidden relative">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-bl-full pointer-events-none" />
                    <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between relative z-10">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-xl shadow-inner">🚑</div>
                        <div>
                          <p className="text-blue-400 text-[10px] font-black uppercase tracking-widest">Assigned Vehicle</p>
                          <h2 className="font-bold text-white text-[15px]">Unit #{ambData.id}</h2>
                        </div>
                      </div>
                      <button onClick={() => fetchAmbulance(ambData.id)} className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 transition-colors">
                        <RefreshCw size={14} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 divide-x divide-slate-800 relative z-10">
                      <div className="p-4 flex flex-col justify-center">
                        <p className="text-slate-500 text-[9px] font-bold uppercase tracking-widest mb-1 flex items-center gap-1"><MapPin size={10}/> Lat</p>
                        <p className="text-white font-mono text-sm">{parseFloat(ambData.latitude)?.toFixed(5)}</p>
                      </div>
                      <div className="p-4 flex flex-col justify-center">
                        <p className="text-slate-500 text-[9px] font-bold uppercase tracking-widest mb-1 flex items-center gap-1"><MapPin size={10}/> Lng</p>
                        <p className="text-white font-mono text-sm">{parseFloat(ambData.longitude)?.toFixed(5)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
