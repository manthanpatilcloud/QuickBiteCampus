import { useMemo, useState } from 'react';
import { Building2, MapPin, Plus, ShieldCheck, Star, Users } from 'lucide-react';
import type {
  AppState,
  CampusLocation,
  Canteen,
  CanteenStatus,
  FeedbackEntry,
  UserAccount,
  UserRole,
} from '../../types/quickbite';
import { IMAGE_ASSETS } from '../../data/seedData';
import { computeCanteenFinance, formatCurrency, getWalkTimeLabel } from '../../utils/quickbiteLogic';
import { AppTopBar } from '../AppTopBar';

interface AdminDashboardProps {
  adminUser: UserAccount;
  state: AppState;
  darkMode: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
  onRegisterCanteen: (canteen: Omit<Canteen, 'id'>) => void;
  onSetCanteenStatus: (canteenId: string, status: CanteenStatus) => void;
  onToggleUserActive: (userId: string) => void;
  onUpdateUserRole: (userId: string, role: UserRole) => void;
  onAddLocation: (location: Omit<CampusLocation, 'id'>) => void;
  onUpdateLocationDistance: (locationId: string, canteenId: string, meters: number) => void;
  onUpdateFeedbackStatus: (feedbackId: string, status: FeedbackEntry['status']) => void;
}

export function AdminDashboard({
  adminUser,
  state,
  darkMode,
  onToggleDark,
  onLogout,
  onRegisterCanteen,
  onSetCanteenStatus,
  onToggleUserActive,
  onUpdateUserRole,
  onAddLocation,
  onUpdateLocationDistance,
  onUpdateFeedbackStatus,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'canteens' | 'users' | 'locations' | 'feedback'>(
    'overview'
  );
  const [notice, setNotice] = useState<string | null>(null);

  // Register canteen form
  const [cName, setCName] = useState('');
  const [cCode, setCCode] = useState('');
  const [cTagline, setCTagline] = useState('');
  const [cUpi, setCUpi] = useState('');
  const [cError, setCError] = useState<string | null>(null);

  // Add campus location form
  const [locName, setLocName] = useState('');
  const [locType, setLocType] = useState<CampusLocation['type']>('Hostel');
  const [locBaseDist, setLocBaseDist] = useState('240');
  const [locError, setLocError] = useState<string | null>(null);

  // Feedback filter
  const [fbFilter, setFbFilter] = useState<'all' | 'complaint' | 'review'>('all');

  if (adminUser.role !== 'admin') {
    return null;
  }

  const campusStats = useMemo(() => {
    const validOrders = state.orders.filter(
      (o) => o.stage !== 'Cancelled' && o.stage !== 'Rejected'
    );
    const grossSales = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const activeCanteens = state.canteens.filter((c) => c.status === 'active').length;
    const openComplaints = state.feedback.filter(
      (f) => f.type === 'complaint' && f.status !== 'Resolved'
    ).length;
    return {
      totalOrders: validOrders.length,
      grossSales,
      activeCanteens,
      openComplaints,
    };
  }, [state.orders, state.canteens, state.feedback]);

  const handleRegisterCanteenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim() || !cCode.trim()) {
      setCError('Canteen name and short code (e.g. NC) are required.');
      return;
    }
    setCError(null);
    onRegisterCanteen({
      name: cName.trim(),
      shortCode: cCode.trim().toUpperCase().slice(0, 3),
      tagline: cTagline.trim() || 'Newly registered campus dining outlet',
      imageUrl: IMAGE_ASSETS.foodCourt,
      rating: 4.5,
      reviewCount: 0,
      status: 'pending',
      openHours: '08:00 AM – 09:00 PM',
      expressSlot: '09:00 AM – 07:00 PM',
      basePrepMinutes: 6,
      parallelCounters: 2,
      delayBufferMinutes: 0,
      upiId: cUpi.trim() || `${cName.trim().toLowerCase().replace(/\s+/g, '')}.quickbite@upi`,
      isMessRedeemable: true,
    });
    setNotice(`Registered "${cName.trim()}" as Pending Approval. Click Approve to activate it for students.`);
    setCName('');
    setCCode('');
    setCTagline('');
    setCUpi('');
  };

  const handleAddLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const base = Number(locBaseDist);
    if (!locName.trim()) {
      setLocError('Enter a hostel, building, or classroom name.');
      return;
    }
    if (!Number.isFinite(base) || base < 50 || base > 1500) {
      setLocError('Enter a realistic walking distance between 50m and 1500m.');
      return;
    }
    setLocError(null);
    const distances: Record<string, number> = {};
    state.canteens.forEach((c, idx) => {
      distances[c.id] = Math.min(650, base + idx * 110);
    });
    onAddLocation({
      name: locName.trim(),
      type: locType,
      distances,
    });
    setNotice(`Added campus location "${locName.trim()}" to the distance matrix.`);
    setLocName('');
  };

  const filteredFeedback = useMemo(
    () => state.feedback.filter((f) => (fbFilter === 'all' ? true : f.type === fbFilter)),
    [state.feedback, fbFilter]
  );

  return (
    <div className="min-h-screen bg-[#FFF8F0] dark:bg-[#14110F] text-[#1C1917] dark:text-[#FFFBF5] theme-surface">
      <AppTopBar
        navItems={[
          { id: 'overview', label: 'Overview', icon: <ShieldCheck className="h-4 w-4" /> },
          { id: 'canteens', label: 'Canteens', icon: <Building2 className="h-4 w-4" /> },
          { id: 'users', label: 'Users', icon: <Users className="h-4 w-4" /> },
          { id: 'locations', label: 'Hostels', icon: <MapPin className="h-4 w-4" /> },
          { id: 'feedback', label: 'Feedback', count: campusStats.openComplaints, icon: <Star className="h-4 w-4" /> },
        ]}
        activeNav={activeTab}
        onSelectNav={(id) => {
          setActiveTab(id as typeof activeTab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        darkMode={darkMode}
        onToggleDark={onToggleDark}
        userName={adminUser.name}
        roleLabel="COLLEGE ADMIN"
        onLogout={onLogout}
      />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <section className="rounded-[26px] border border-[#F0DFCE] dark:border-[#382C25] bg-gradient-to-br from-[#FFFDF9] via-[#FFF4E5] to-[#FFE6C7] dark:from-[#231B16] dark:via-[#221914] dark:to-[#2D1D13] p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#BC3D0A] dark:text-[#FB923C]">
            CAMPUS DINING GOVERNANCE
          </p>
          <h1 className="font-display text-3xl font-extrabold mt-1.5">College Admin Dashboard</h1>
          <p className="text-sm text-[#6B625B] dark:text-[#A8A29E] mt-1">
            Approve or suspend canteens, manage accounts and hostel distances, and oversee campus-wide dining operations.
          </p>
        </section>

        {notice ? (
          <div
            role="status"
            className="flex items-center justify-between gap-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/35 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-200"
          >
            <span className="font-medium">{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Campus KPI Row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5">
            <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">Active Canteens</p>
            <p className="mt-2 font-mono-num text-2xl font-bold">
              {campusStats.activeCanteens} / {state.canteens.length}
            </p>
          </div>
          <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5">
            <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">Campus Orders</p>
            <p className="mt-2 font-mono-num text-2xl font-bold">{campusStats.totalOrders}</p>
          </div>
          <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5">
            <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">Campus Gross Sales</p>
            <p className="mt-2 font-mono-num text-2xl font-bold text-[#F97316] dark:text-[#FB923C]">
              {formatCurrency(campusStats.grossSales)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5">
            <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">Open Complaints</p>
            <p className="mt-2 font-mono-num text-2xl font-bold">{campusStats.openComplaints}</p>
          </div>
        </section>

        {/* ===================== OVERVIEW TAB ===================== */}
        {activeTab === 'overview' ? (
          <section className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#F3E8DC] dark:border-[#332B26]">
              <h2 className="font-display text-lg font-bold">Campus-Wide Canteen Performance</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] text-xs text-[#57534E] dark:text-[#A8A29E]">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Canteen</th>
                    <th className="px-6 py-3 font-semibold">Status</th>
                    <th className="px-6 py-3 font-semibold text-right">Orders</th>
                    <th className="px-6 py-3 font-semibold text-right">Active Queue</th>
                    <th className="px-6 py-3 font-semibold text-right">Online Sales</th>
                    <th className="px-6 py-3 font-semibold text-right">COD Collected</th>
                    <th className="px-6 py-3 font-semibold text-right">Net Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3E8DC] dark:divide-[#332B26]">
                  {state.canteens.map((canteen) => {
                    const fin = computeCanteenFinance(canteen.id, state.orders, state.canteenExpenses);
                    return (
                      <tr key={canteen.id}>
                        <td className="px-6 py-3.5 font-semibold">{canteen.name}</td>
                        <td className="px-6 py-3.5 text-xs uppercase font-semibold">
                          <span
                            className={
                              canteen.status === 'active'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : canteen.status === 'pending'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }
                          >
                            {canteen.status}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono-num">{fin.totalOrders}</td>
                        <td className="px-6 py-3.5 text-right font-mono-num">{fin.activeKitchenLoad}</td>
                        <td className="px-6 py-3.5 text-right font-mono-num">
                          {formatCurrency(fin.onlineRevenue)}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono-num">
                          {formatCurrency(fin.cashCollectedCod)}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono-num font-bold text-[#F97316] dark:text-[#FB923C]">
                          {formatCurrency(fin.netCanteenBalance)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {/* ===================== CANTEENS REGISTRY TAB ===================== */}
        {activeTab === 'canteens' ? (
          <div className="space-y-6">
            <form
              onSubmit={handleRegisterCanteenSubmit}
              className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#F97316]" />
                <span>Register New Campus Canteen</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  aria-label="Canteen name"
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="Canteen name (e.g. Sports Cafe)"
                  className="rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3.5 py-2 text-sm"
                />
                <input
                  type="text"
                  aria-label="Short code"
                  value={cCode}
                  onChange={(e) => setCCode(e.target.value)}
                  placeholder="Token prefix (e.g. SC)"
                  className="rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3.5 py-2 text-sm font-mono-num"
                />
                <input
                  type="text"
                  aria-label="Tagline"
                  value={cTagline}
                  onChange={(e) => setCTagline(e.target.value)}
                  placeholder="Specialties (e.g. Smoothies & wraps)"
                  className="rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3.5 py-2 text-sm"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label="UPI ID"
                    value={cUpi}
                    onChange={(e) => setCUpi(e.target.value)}
                    placeholder="sports.quickbite@upi"
                    className="flex-1 rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-xs font-mono-num"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#F97316] hover:bg-[#EA580C] px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    Register
                  </button>
                </div>
              </div>
              {cError ? <p className="text-xs text-rose-600 dark:text-rose-400">{cError}</p> : null}
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {state.canteens.map((canteen) => (
                <div
                  key={canteen.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono-num text-[#57534E] dark:text-[#A8A29E]">
                        {canteen.shortCode} · {canteen.openHours} · UPI: {canteen.upiId}
                      </p>
                      <h3 className="font-display text-xl font-bold mt-0.5">{canteen.name}</h3>
                      <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">{canteen.tagline}</p>
                    </div>
                    <span
                      className={`text-xs font-bold uppercase shrink-0 ${
                        canteen.status === 'active'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : canteen.status === 'pending'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {canteen.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-3 border-t border-[#F3E8DC] dark:border-[#332B26]">
                    {canteen.status !== 'active' ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSetCanteenStatus(canteen.id, 'active');
                          setNotice(`${canteen.name} is now Active and open to student orders.`);
                        }}
                        className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        {canteen.status === 'pending' ? 'Approve & Activate' : 'Activate Canteen'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onSetCanteenStatus(canteen.id, 'suspended');
                          setNotice(`${canteen.name} suspended — student ordering blocked.`);
                        }}
                        className="rounded-xl border border-rose-300 dark:border-rose-800 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/35 cursor-pointer"
                      >
                        Suspend Canteen
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* ===================== USERS & ROLES TAB ===================== */}
        {activeTab === 'users' ? (
          <section className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#F3E8DC] dark:border-[#332B26] flex items-center gap-2">
              <Users className="h-4 w-4 text-[#F97316]" />
              <h2 className="font-display text-lg font-bold">Campus Accounts &amp; Role Permissions</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] text-xs text-[#57534E] dark:text-[#A8A29E]">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Username</th>
                    <th className="px-6 py-3 font-semibold">Name</th>
                    <th className="px-6 py-3 font-semibold">Role</th>
                    <th className="px-6 py-3 font-semibold">Permissions</th>
                    <th className="px-6 py-3 font-semibold text-right">Account Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3E8DC] dark:divide-[#332B26]">
                  {state.users.map((u) => {
                    const isSelf = u.id === adminUser.id;
                    return (
                      <tr key={u.id}>
                        <td className="px-6 py-3 font-mono-num font-semibold">{u.username}</td>
                        <td className="px-6 py-3">{u.name}</td>
                        <td className="px-6 py-3">
                          <select
                            aria-label={`Role for ${u.username}`}
                            disabled={isSelf}
                            value={u.role}
                            onChange={(e) => {
                              onUpdateUserRole(u.id, e.target.value as UserRole);
                              setNotice(`Updated role for ${u.username}.`);
                            }}
                            className="rounded-lg border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-2.5 py-1 text-xs disabled:opacity-60"
                          >
                            <option value="student">Student</option>
                            <option value="canteen_staff">Canteen Staff</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td className="px-6 py-3 text-xs text-[#57534E] dark:text-[#A8A29E]">
                          {u.permissions.join(' · ')}
                        </td>
                        <td className="px-6 py-3 text-right">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => {
                              onToggleUserActive(u.id);
                              setNotice(`${u.active ? 'Suspended' : 'Activated'} account ${u.username}.`);
                            }}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                              u.active
                                ? 'border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                                : 'border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {u.active ? 'Active' : 'Suspended'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {/* ===================== HOSTELS & LOCATIONS TAB ===================== */}
        {activeTab === 'locations' ? (
          <div className="space-y-6">
            <form
              onSubmit={handleAddLocationSubmit}
              className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Plus className="h-4 w-4 text-[#F97316]" />
                <span>Add Campus Hostel or Building</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  aria-label="Location name"
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  placeholder="e.g. Innovation Lab / Hostel D"
                  className="sm:col-span-2 rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3.5 py-2 text-sm"
                />
                <select
                  aria-label="Location type"
                  value={locType}
                  onChange={(e) => setLocType(e.target.value as CampusLocation['type'])}
                  className="rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-sm"
                >
                  <option value="Hostel">Hostel</option>
                  <option value="Academic">Academic</option>
                  <option value="Library">Library</option>
                  <option value="Building">Building</option>
                </select>
                <div className="flex gap-2">
                  <input
                    type="number"
                    aria-label="Base distance meters"
                    min={50}
                    max={1500}
                    value={locBaseDist}
                    onChange={(e) => setLocBaseDist(e.target.value)}
                    className="w-24 rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-sm font-mono-num"
                  />
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-[#F97316] hover:bg-[#EA580C] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
              {locError ? <p className="text-xs text-rose-600 dark:text-rose-400">{locError}</p> : null}
            </form>

            <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#F3E8DC] dark:border-[#332B26] flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#F97316]" />
                <h2 className="font-display text-lg font-bold">Campus Distance Matrix (Meters)</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] text-xs text-[#57534E] dark:text-[#A8A29E]">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Location</th>
                      {state.canteens.map((c) => (
                        <th key={c.id} className="px-4 py-3 font-semibold">
                          {c.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3E8DC] dark:divide-[#332B26]">
                    {state.locations.map((loc) => (
                      <tr key={loc.id}>
                        <td className="px-6 py-3 font-semibold whitespace-nowrap">
                          {loc.name}{' '}
                          <span className="text-xs font-normal text-[#57534E] dark:text-[#A8A29E]">
                            ({loc.type})
                          </span>
                        </td>
                        {state.canteens.map((c) => {
                          const dist = loc.distances[c.id] ?? 350;
                          return (
                            <td key={c.id} className="px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  aria-label={`Distance from ${loc.name} to ${c.name}`}
                                  min={50}
                                  max={1500}
                                  value={dist}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    if (Number.isFinite(val) && val >= 50) {
                                      onUpdateLocationDistance(loc.id, c.id, Math.round(val));
                                    }
                                  }}
                                  className="w-20 rounded-lg border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-2 py-1 text-xs font-mono-num"
                                />
                                <span className="text-[11px] text-[#57534E] dark:text-[#A8A29E] whitespace-nowrap">
                                  {getWalkTimeLabel(dist)}
                                </span>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}

        {/* ===================== FEEDBACK & COMPLAINTS TAB ===================== */}
        {activeTab === 'feedback' ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#F97316]" />
                <span>Student Feedback &amp; Complaints</span>
              </h2>
              <div className="flex items-center gap-1 rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-1">
                {(['all', 'complaint', 'review'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFbFilter(f)}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize cursor-pointer ${
                      fbFilter === f
                        ? 'bg-[#F97316] text-white'
                        : 'text-[#57534E] dark:text-[#A8A29E]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {filteredFeedback.map((fb) => (
                <div
                  key={fb.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 text-xs text-[#57534E] dark:text-[#A8A29E]">
                      <span className="font-semibold text-[#1C1917] dark:text-[#FFFBF5]">
                        {fb.canteenName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize font-semibold text-[#F97316] dark:text-[#FB923C]">
                        {fb.type}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>By {fb.studentName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono-num">
                        <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                        {fb.rating}/5
                      </span>
                    </div>
                    <p className="text-sm">{fb.comment}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {(['Open', 'Reviewed', 'Resolved'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          onUpdateFeedbackStatus(fb.id, st);
                          setNotice(`Marked feedback as ${st}.`);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          fb.status === st
                            ? 'bg-[#F97316] text-white'
                            : 'border border-[#F3E8DC] dark:border-[#332B26] text-[#57534E] dark:text-[#A8A29E]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
