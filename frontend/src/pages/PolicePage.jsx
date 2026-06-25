import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ChevronLeft, Plus, Filter, MapPin, Radio,
  Clock, X, Shield, Check, Trash2, Activity, Navigation, LogOut, User, BadgeCheck
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { SelectField } from '../components/FormField';
import { StatusBadge } from '../components/StatusBadge';
import LocationSearch from '../components/LocationSearch';
import {
  addIncident, getIncidents, resolveIncident, deleteIncident,
  createPoliceUpdate, getPoliceUpdates, clearPoliceUpdate,
  getAmbulances,
} from '../services/api';
import { useAuth } from '../context/AuthContext';

const INCIDENT_TYPES = [
  { value: 'traffic',      label: 'Traffic Jam'        },
  { value: 'accident',     label: 'Accident'           },
  { value: 'roadblock',    label: 'Road Closure'       },
  { value: 'signal',       label: 'Signal Failure'     },
  { value: 'vip',          label: 'VIP Movement'       },
  { value: 'waterlogging', label: 'Waterlogging'       },
  { value: 'breakdown',    label: 'Vehicle Breakdown'  },
  { value: 'rally',        label: 'Rally / Protest'    },
];

const ROAD_STATUS = [
  { value: 'blocked', label: 'Blocked' },
  { value: 'open',    label: 'Open'    },
];

const SEVERITY_OPTIONS = [
  { value: 'low',    label: 'Low'    },
  { value: 'medium', label: 'Medium' },
  { value: 'high',   label: 'High'   },
];

function Tab({ label, active, onClick, count }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-3 rounded-2xl text-[11px] sm:text-[14px] font-black uppercase tracking-widest transition-all ${
        active
          ? 'bg-amber-500 text-slate-900 shadow-[0_0_20px_rgba(245,158,11,0.4)]'
          : 'bg-slate-800/50 text-slate-400 hover:bg-slate-800 hover:text-white border border-slate-700/50'
      }`}
    >
      {label}
      {count !== undefined && (
        <span className={`px-2 py-0.5 rounded-full text-[11px] ${active ? 'bg-slate-900 text-amber-500' : 'bg-slate-700 text-slate-300'}`}>{count}</span>
      )}
    </button>
  );
}

function SeverityBar({ severity }) {
  const numericSev = typeof severity === 'string'
    ? severity === 'high' ? 8 : severity === 'medium' ? 5 : 2
    : severity;
  const color = numericSev >= 8 ? 'from-red-600 to-red-400' : numericSev >= 5 ? 'from-orange-500 to-orange-300' : 'from-yellow-500 to-yellow-300';
  const glow = numericSev >= 8 ? 'shadow-[0_0_10px_rgba(239,68,68,0.5)]' : numericSev >= 5 ? 'shadow-[0_0_10px_rgba(249,115,22,0.5)]' : '';
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden shadow-inner">
        <div className={`h-full rounded-full bg-gradient-to-r ${color} ${glow}`} style={{ width: `${numericSev * 10}%` }} />
      </div>
      <span className="text-[12px] font-black font-inter text-slate-300 w-12 text-right">LVL {numericSev}</span>
    </div>
  );
}

function IncidentCard({ incident, onResolve }) {
  const [resolving, setResolving] = useState(false);
  const sev = incident.severity;
  const isHigh = sev === 'high' || Number(sev) >= 8;
  const isMed  = sev === 'medium' || (Number(sev) >= 5 && !isHigh);
  const sevColor = isHigh
    ? 'bg-red-500/10 border-red-500/30 text-red-400'
    : isMed
    ? 'bg-orange-500/10 border-orange-500/30 text-orange-400'
    : 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400';
  const isResolved = incident.resolved === true || incident.status === 'Resolved';
  const typeLabel = INCIDENT_TYPES.find(t => t.value === incident.type)?.label
    || (incident.type ? incident.type.charAt(0).toUpperCase() + incident.type.slice(1) : 'Unknown');
  const radius = incident.impact_radius || incident.radius || 0;
  const createdAt = incident.created_at
    ? new Date(incident.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

  async function handleResolve() {
    setResolving(true);
    try {
      await resolveIncident(incident.id);
      onResolve?.();
    } catch (err) {
      console.error('Resolve failed:', err);
    } finally {
      setResolving(false);
    }
  }

  return (
    <div className={`p-4 sm:p-6 rounded-2xl border flex flex-col md:flex-row md:items-center gap-4 sm:gap-6 ${isResolved ? 'border-slate-800 bg-slate-900/40 opacity-60' : 'border-slate-700 bg-slate-800/80 backdrop-blur-xl shadow-xl hover:bg-slate-800 transition-colors'}`}>
      
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <div className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${sevColor}`}>{String(sev).toUpperCase()}</div>
          <span className="font-poppins font-black text-white text-[18px]">{typeLabel}</span>
          <span className="text-slate-500 font-bold font-inter text-[12px]">#{incident.id}</span>
          {isResolved && <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-700 text-slate-400 border border-slate-600">RESOLVED</span>}
        </div>
        <div className="max-w-md">
          <SeverityBar severity={sev} />
        </div>
        <div className="flex flex-wrap items-center gap-5 mt-4 text-[12px] text-slate-400 font-bold uppercase tracking-wider">
          <span className="flex items-center gap-1.5"><MapPin size={14} className="text-blue-400" />{parseFloat(incident.latitude)?.toFixed(4)}, {parseFloat(incident.longitude)?.toFixed(4)}</span>
          {radius > 0 && <span className="flex items-center gap-1.5"><Radio size={14} className="text-amber-400" />{radius}M Radius</span>}
          {createdAt && <span className="flex items-center gap-1.5"><Clock size={14} className="text-emerald-400" />{createdAt}</span>}
        </div>
      </div>

      {!isResolved && (
        <button
          onClick={handleResolve}
          disabled={resolving}
          className="flex-shrink-0 flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 font-black text-[13px] uppercase tracking-widest transition-all disabled:opacity-50"
        >
          {resolving
            ? <><span className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />Resolving…</>
            : <><Check size={16} />Mark Clear</>}
        </button>
      )}
    </div>
  );
}

function ActiveRoutesPanel({ ambulances }) {
  const active = ambulances.filter(a => a.status === 'ACTIVE' && a.destination);
  if (!active.length) return null;
  return (
    <div className="sm:col-span-2 bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 shadow-inner">
      <div className="flex items-center gap-2 mb-3">
        <Navigation size={16} className="text-amber-400" />
        <p className="text-[12px] font-black text-amber-400 uppercase tracking-widest">Priority Live Routes</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {active.map(a => (
          <div key={a.id} className="flex items-center gap-3 bg-slate-900/80 rounded-xl px-4 py-3 border border-slate-700">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center text-xl">🚑</div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-black text-white truncate">
                Unit #{a.id} · {a.driver_name}
              </p>
              <p className="text-[11px] text-slate-400 font-bold truncate mt-0.5">
                {a.source_name || 'Dispatch'} <span className="text-amber-500 mx-1">→</span> <span className="text-amber-100">{a.destination}</span>
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function IncidentsTab({ ambulances }) {
  const [type, setType]         = useState('');
  const [severity, setSeverity] = useState(5);
  const [location, setLocation] = useState(null);
  const [radius, setRadius]     = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus]     = useState('idle');
  const [msg, setMsg]           = useState('');
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter]     = useState('Active');
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading]   = useState(true);

  async function fetchIncidents() {
    try { const res = await getIncidents(); setIncidents(res.data || []); }
    catch { setIncidents([]); }
    finally { setLoading(false); }
  }
  useEffect(() => { fetchIncidents(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!location) { setStatus('error'); setMsg('Please select a location.'); return; }
    setStatus('loading');
    try {
      await addIncident({ type, severity: Number(severity), latitude: location.lat, longitude: location.lng, radius: Number(radius) || 300, description });
      setStatus('success'); setMsg('Incident reported successfully.');
      setType(''); setSeverity(5); setLocation(null); setRadius(''); setDescription('');
      setShowForm(false); fetchIncidents();
    } catch (err) {
      setStatus('error'); setMsg(err instanceof Error ? err.message : 'Failed to report incident.');
    }
  }

  const filtered = filter === 'All' ? incidents : filter === 'Active' ? incidents.filter(i => !i.resolved) : incidents.filter(i => i.resolved);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-slate-800/50 p-4 rounded-2xl border border-slate-700/50 backdrop-blur-md gap-4">
        <div className="flex items-center gap-2">
          <Filter size={16} className="text-slate-400" />
          <div className="flex flex-wrap gap-1.5">
            {['All','Active','Resolved'].map(f => (
              <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-xl text-[11px] sm:text-[12px] font-black uppercase tracking-widest transition-all ${filter === f ? 'bg-amber-500 text-slate-900 shadow-lg shadow-amber-500/20' : 'bg-slate-700/50 text-slate-400 hover:bg-slate-700'}`}>{f}</button>
            ))}
          </div>
        </div>
        <button
          onClick={() => setShowForm(v => !v)}
          className="flex items-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white font-black text-[11px] sm:text-[13px] uppercase tracking-widest transition-all shadow-lg shadow-red-500/30"
        >
          {showForm ? <X size={16} /> : <Plus size={16} />}
          {showForm ? 'Cancel' : 'Broadcast Incident'}
        </button>
      </div>

      {showForm && (
        <div className="bg-slate-800/90 backdrop-blur-xl rounded-3xl border border-slate-700 shadow-2xl p-4 sm:p-8 animate-in fade-in slide-in-from-top-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center text-red-500"><AlertTriangle size={20} /></div>
            <h2 className="font-black text-white text-2xl uppercase tracking-wide">Emergency Broadcast</h2>
          </div>
          <p className="text-slate-400 font-bold text-sm mb-8 uppercase tracking-widest">Alert all active units and reroute traffic</p>
          
          <form onSubmit={handleSubmit} className="flex flex-col sm:grid sm:grid-cols-2 gap-5 sm:gap-6">
            <div className="sm:col-span-2">
              <ActiveRoutesPanel ambulances={ambulances} />
            </div>
            
            <div className="bg-slate-900/50 p-4 sm:p-5 rounded-2xl border border-slate-700/50 flex flex-col gap-5 sm:col-span-2">
               <div className="flex flex-col sm:grid sm:grid-cols-2 gap-5 sm:gap-6">
                 <div>
                   <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 block mb-2">Incident Type</label>
                   <select value={type} onChange={e=>setType(e.target.value)} required className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-600 text-white font-bold focus:ring-2 focus:ring-amber-500 appearance-none">
                     <option value="" disabled>Select Type...</option>
                     {INCIDENT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                   </select>
                 </div>
                 <div>
                   <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 block mb-2">Severity Level: {severity}</label>
                   <input type="range" min="1" max="10" value={severity} onChange={e => setSeverity(Number(e.target.value))} className="w-full accent-red-500 mt-2" />
                   <div className="flex justify-between text-[10px] text-slate-500 font-black uppercase tracking-widest mt-2"><span>Minor</span><span>Major</span><span>Critical</span></div>
                 </div>
               </div>
            </div>

            <div className="sm:col-span-2 bg-slate-900/50 p-4 sm:p-5 rounded-2xl border border-slate-700/50">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 block mb-2">Pinpoint Location</label>
              <LocationSearch label="" value={location} onChange={setLocation} placeholder="Search intersection or landmark..." required />
            </div>

            <div>
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 block mb-2">Impact Zone (Meters)</label>
              <input type="number" value={radius} onChange={e => setRadius(e.target.value)} placeholder="300" min="50" className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-600 text-white font-bold focus:ring-2 focus:ring-amber-500 placeholder-slate-500" />
            </div>
            <div>
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 block mb-2">Dispatch Notes</label>
              <input type="text" value={description} onChange={e => setDescription(e.target.value)} placeholder="Additional context..." className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-600 text-white font-bold focus:ring-2 focus:ring-amber-500 placeholder-slate-500" />
            </div>
            
            <div className="sm:col-span-2 mt-4">
              <button type="submit" disabled={status === 'loading'} className="w-full py-4 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-900 font-black text-[15px] uppercase tracking-widest transition-all flex items-center justify-center gap-3 shadow-lg shadow-amber-500/20">
                {status === 'loading' ? <><span className="w-5 h-5 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />Transmitting…</> : <><Radio size={18} />Broadcast & Auto-Reroute EMS</>}
              </button>
            </div>
            {msg && <div className="sm:col-span-2 mt-2"><StatusBadge status={status} message={msg} /></div>}
          </form>
        </div>
      )}

      <div className="flex flex-col gap-4">
        {loading ? <div className="text-center py-12 text-slate-500 font-black uppercase tracking-widest text-sm">Accessing Database…</div>
          : filtered.length === 0 ? <div className="text-center py-12 bg-slate-800/30 rounded-3xl border border-slate-700 border-dashed text-slate-500 font-black uppercase tracking-widest text-sm">No Active Incidents</div>
          : filtered.map(inc => <IncidentCard key={inc.id} incident={inc} onResolve={fetchIncidents} />)}
      </div>
    </div>
  );
}

function TrafficUpdatesTab() {
  const [roadName, setRoadName]     = useState('');
  const [roadStatus, setRoadStatus] = useState('blocked');
  const [severity, setSeverity]     = useState('high');
  const [location, setLocation]     = useState(null);
  const [radius, setRadius]         = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus]         = useState('idle');
  const [msg, setMsg]               = useState('');
  const [updates, setUpdates]       = useState([]);
  const [loading, setLoading]       = useState(true);
  const [clearingId, setClearingId] = useState(null);

  async function fetchUpdates() {
    try { const res = await getPoliceUpdates(); setUpdates(res.data || []); }
    catch { setUpdates([]); }
    finally { setLoading(false); }
  }
  useEffect(() => { fetchUpdates(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!location) { setStatus('error'); setMsg('Please select a location.'); return; }
    setStatus('loading');
    try {
      await createPoliceUpdate({ road_name: roadName, status: roadStatus, severity, latitude: location.lat, longitude: location.lng, impact_radius: Number(radius) || 500, description });
      setStatus('success'); setMsg(`Update for "${roadName}" live.`);
      setRoadName(''); setRoadStatus('blocked'); setSeverity('high'); setLocation(null); setRadius(''); setDescription('');
      fetchUpdates();
    } catch (err) {
      setStatus('error'); setMsg(err instanceof Error ? err.message : 'Failed to submit update.');
    }
  }

  async function handleClear(id) {
    setClearingId(id);
    try { await clearPoliceUpdate(id); fetchUpdates(); }
    catch {} finally { setClearingId(null); }
  }

  return (
    <div className="flex flex-col xl:flex-row gap-8 items-start">
      
      {/* Logger Form */}
      <div className="w-full xl:w-[450px] flex-shrink-0 bg-slate-800/80 backdrop-blur-xl rounded-3xl border border-slate-700 shadow-2xl p-4 sm:p-8 sticky top-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-500"><Activity size={20} /></div>
          <h2 className="font-black text-white text-xl uppercase tracking-wide">Update Road Log</h2>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 block mb-2">Road Identifier</label>
            <input type="text" value={roadName} onChange={e => setRoadName(e.target.value)} placeholder="e.g. Outer Ring Road" required className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-600 text-white font-bold focus:ring-2 focus:ring-blue-500 placeholder-slate-600" />
          </div>
          <div className="flex flex-col sm:grid sm:grid-cols-2 gap-4">
             <div>
               <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 block mb-2">Condition</label>
               <select value={roadStatus} onChange={e=>setRoadStatus(e.target.value)} required className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-600 text-white font-bold focus:ring-2 focus:ring-blue-500 appearance-none">
                 <option value="blocked">BLOCKED</option>
                 <option value="open">OPEN</option>
               </select>
             </div>
             <div>
               <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 block mb-2">Severity</label>
               <select value={severity} onChange={e=>setSeverity(e.target.value)} required className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-600 text-white font-bold focus:ring-2 focus:ring-blue-500 appearance-none uppercase">
                 <option value="low">LOW</option><option value="medium">MEDIUM</option><option value="high">HIGH</option>
               </select>
             </div>
          </div>
          
          <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-700/50">
             <LocationSearch label="Coordinates" value={location} onChange={setLocation} placeholder="Search Map..." required />
          </div>
          
          <div className="flex flex-col sm:grid sm:grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 block mb-2">Affected Radius</label>
              <input type="number" value={radius} onChange={e => setRadius(e.target.value)} placeholder="500m" className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-600 text-white font-bold focus:ring-2 focus:ring-blue-500 placeholder-slate-600" />
            </div>
            <div className="col-span-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 block mb-2">Official Notes</label>
              <input type="text" value={description} onChange={e => setDescription(e.target.value)} placeholder="..." className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-600 text-white font-bold focus:ring-2 focus:ring-blue-500 placeholder-slate-600" />
            </div>
          </div>
          
          <button type="submit" disabled={status === 'loading'} className="mt-2 w-full py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-black text-[14px] uppercase tracking-widest transition-all flex items-center justify-center gap-3 shadow-lg shadow-blue-500/20">
            {status === 'loading' ? <><span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />Syncing…</> : <><Check size={18} />Publish Update</>}
          </button>
          {msg && <StatusBadge status={status} message={msg} />}
        </form>
      </div>

      {/* Log List */}
      <div className="flex-1 w-full bg-slate-800/40 backdrop-blur-md rounded-3xl border border-slate-700/50 shadow-xl overflow-hidden flex flex-col h-full min-h-[600px]">
        <div className="px-4 sm:px-8 py-4 sm:py-6 border-b border-slate-700/50 flex flex-col sm:flex-row items-start sm:items-center justify-between bg-slate-800/80 gap-3">
          <h2 className="font-black text-white text-lg uppercase tracking-widest">Active Road Database</h2>
          <span className="text-[12px] text-blue-400 font-bold bg-blue-500/10 px-3 py-1 rounded-full border border-blue-500/20">{updates.length} ENTRIES</span>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {loading ? <div className="text-center py-12 text-slate-500 font-black uppercase tracking-widest">Scanning Grid…</div>
            : updates.length === 0 ? <div className="text-center py-20 border-2 border-dashed border-slate-700 rounded-2xl text-slate-500 font-black uppercase tracking-widest">Database Empty</div>
            : updates.map(u => (
            <div key={u.id} className="flex flex-col sm:flex-row sm:items-center gap-5 p-5 rounded-2xl bg-slate-900/60 border border-slate-700 hover:bg-slate-800 transition-colors shadow-inner">
              <div className={`w-12 h-12 rounded-2xl border-2 flex items-center justify-center font-black text-xl flex-shrink-0 ${u.status === 'blocked' ? 'bg-red-500/10 border-red-500/30 text-red-500' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'}`}>
                {(u.road_name || 'X').charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <span className="font-black text-white text-[16px] truncate">{u.road_name}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${u.status === 'blocked' ? 'bg-red-500/20 border-red-500/40 text-red-400' : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'}`}>
                    {u.status}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-bold uppercase tracking-wider">
                  <span className={`px-1.5 py-0.5 rounded bg-slate-800 border ${u.severity==='high'?'border-red-500/50 text-red-400':u.severity==='medium'?'border-orange-500/50 text-orange-400':'border-yellow-500/50 text-yellow-400'}`}>SEV: {u.severity}</span>
                  <span>{u.impact_radius}m</span>
                  {u.description && <span>· "{u.description}"</span>}
                  <span className="text-slate-600 ml-auto">ID:{u.id}</span>
                </div>
              </div>
              
              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 sm:border-l sm:border-slate-700 sm:pl-5">
                <div className="flex items-center gap-1 text-[11px] font-black text-slate-500">
                  <MapPin size={12} /> {parseFloat(u.latitude)?.toFixed(3)}, {parseFloat(u.longitude)?.toFixed(3)}
                </div>
                {u.status === 'blocked' && (
                  <button onClick={() => handleClear(u.id)} disabled={clearingId === u.id} className="px-4 py-2 flex items-center justify-center gap-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 font-black text-[11px] uppercase tracking-widest transition-colors disabled:opacity-50">
                    {clearingId === u.id ? <span className="w-3 h-3 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /> : <><Check size={14}/> Set Open</>}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProfileTab({ user }) {
  return (
    <div className="max-w-3xl mx-auto py-6 sm:py-10">
      <div className="bg-slate-800/80 backdrop-blur-xl rounded-3xl shadow-2xl border border-slate-700 overflow-hidden relative">
        <div className="absolute top-0 inset-x-0 h-40 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-800" />
        <div className="absolute top-0 inset-x-0 h-40 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-20" />
        
        <div className="relative pt-24 px-4 sm:px-8 pb-6 sm:pb-10 flex flex-col items-center text-center">
          <div className="w-32 h-32 rounded-3xl bg-slate-900 border-4 border-slate-800 flex items-center justify-center text-white font-black text-5xl mb-6 shadow-2xl transform rotate-3 hover:rotate-0 transition-transform">
            {(user?.name || 'P').charAt(0).toUpperCase()}
          </div>
          
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-blue-500/10 border border-blue-500/30 rounded-full text-blue-400 text-[11px] font-black uppercase tracking-widest mb-4">
            <Shield size={14} /> Traffic Command Officer
          </div>
          
          <h2 className="text-4xl font-black text-white tracking-tight">{user?.name || 'Police Officer'}</h2>
          <p className="text-slate-400 font-bold text-[15px] mt-2">{user?.email}</p>
        </div>
        
        <div className="px-4 sm:px-8 pb-6 sm:pb-12 pt-4 border-t border-slate-700/50 bg-slate-900/50">
           <h3 className="text-[12px] font-black text-slate-500 uppercase tracking-widest mb-6 text-center">Official Credentials</h3>
           <div className="flex flex-col sm:grid sm:grid-cols-2 gap-5 sm:gap-6">
             <div className="bg-slate-800 border border-slate-700 p-6 rounded-2xl flex items-center gap-5 hover:bg-slate-700/50 transition-colors">
               <div className="w-14 h-14 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-500 border border-amber-500/20"><Shield size={24} /></div>
               <div>
                 <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-1">Assigned Division</p>
                 <p className="text-[16px] font-bold text-white">Central Traffic HQ</p>
               </div>
             </div>
             <div className="bg-slate-800 border border-slate-700 p-6 rounded-2xl flex items-center gap-5 hover:bg-slate-700/50 transition-colors">
               <div className="w-14 h-14 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-500 border border-blue-500/20"><BadgeCheck size={24} /></div>
               <div>
                 <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-1">Clearance Level</p>
                 <p className="text-[16px] font-bold text-white">Level 4 (City-Wide)</p>
               </div>
             </div>
           </div>
        </div>
      </div>
    </div>
  );
}

export default function PolicePage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [tab, setTab] = useState('incidents');
  const [incidents, setIncidents] = useState([]);
  const [updates, setUpdates]     = useState([]);
  const [ambulances, setAmbulances] = useState([]);

  useEffect(() => {
    Promise.allSettled([getIncidents(), getPoliceUpdates(), getAmbulances()]).then(([incRes, updRes, ambRes]) => {
      if (incRes.status === 'fulfilled') setIncidents(incRes.value?.data || []);
      if (updRes.status === 'fulfilled') setUpdates(updRes.value?.data || []);
      if (ambRes.status === 'fulfilled') setAmbulances(ambRes.value?.data || []);
    });
  }, []);

  const activeCount = incidents.filter(i => !i.resolved).length;
  const blockedCount = updates.filter(u => u.status === 'blocked').length;

  return (
    <div className="min-h-screen font-inter bg-black text-slate-200 relative flex flex-col overflow-x-hidden">
      
      {/* ── High-Tech Dark Background ── */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="absolute inset-0 bg-slate-950" />
        <div className="absolute inset-0 opacity-40 bg-[url('https://www.transparenttextures.com/patterns/hexellence.png')]" />
        <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-blue-600/10 rounded-full blur-[120px] mix-blend-screen transform -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-amber-600/10 rounded-full blur-[100px] mix-blend-screen transform translate-x-1/3 translate-y-1/3" />
      </div>

      {/* ── Header ── */}
      <div className="relative z-10 border-b border-slate-800 bg-slate-900/60 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col md:flex-row md:items-center justify-between gap-6">
          
          <div className="flex items-center gap-5">
            <div className="relative group cursor-pointer" onClick={() => navigate('/')}>
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 p-0.5">
                <div className="w-full h-full bg-slate-900 rounded-[14px] flex items-center justify-center">
                  <Shield size={28} className="text-amber-500" />
                </div>
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
                <span className="text-red-500 font-black text-[10px] uppercase tracking-widest">Live Command</span>
              </div>
              <h1 className="font-black text-2xl text-white tracking-tight uppercase">Central Dispatch</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
             <button onClick={() => navigate('/')} className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[12px] uppercase tracking-widest transition-colors flex items-center gap-2 border border-slate-700/50">
               <ChevronLeft size={14} /> System Core
             </button>
             <button onClick={() => navigate('/map')} className="px-5 py-2.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 font-black text-[12px] uppercase tracking-widest transition-colors flex items-center gap-2 border border-blue-500/30 shadow-lg shadow-blue-500/10">
               <Navigation size={14} /> Operations Map
             </button>
             <button onClick={() => { logout(); navigate('/login'); }} className="px-4 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 font-black text-[12px] uppercase tracking-widest transition-colors flex items-center gap-2 border border-red-500/30">
               <LogOut size={14} /> Exit
             </button>
          </div>

        </div>
      </div>

      <div className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-8 flex flex-col">
        {/* Navigation Tabs */}
        <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl shadow-xl border border-slate-700/50 p-2 flex flex-wrap gap-2 items-center justify-between mb-8">
          <div className="flex flex-wrap gap-2">
            <Tab label="Priority Incidents" active={tab === 'incidents'} onClick={() => setTab('incidents')} count={activeCount} />
            <Tab label="Road Status Network" active={tab === 'road'}      onClick={() => setTab('road')}      count={blockedCount} />
          </div>
          <button
            onClick={() => setTab('profile')}
            className={`flex items-center gap-2 px-3 sm:px-6 py-2 sm:py-3 rounded-2xl text-[11px] sm:text-[14px] font-black uppercase tracking-widest transition-all ${tab === 'profile' ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 shadow-inner' : 'bg-transparent text-slate-400 hover:text-white hover:bg-slate-800'}`}
          >
            <User size={16} /> Officer Profile
          </button>
        </div>

        <main className="flex-1 w-full flex flex-col">
          {tab === 'incidents' && <IncidentsTab ambulances={ambulances} />}
          {tab === 'road'      && <TrafficUpdatesTab />}
          {tab === 'profile'   && <ProfileTab user={user} />}
        </main>
      </div>
    </div>
  );
}
