import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Eraser,
  HelpCircle,
  Inbox,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PenTool,
  PhoneOff,
  PlusCircle,
  Send,
  Trash2,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';

const ICE_SERVERS = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

export default function LiveVC() {
  const { user } = useApp();
  const [tab, setTab] = useState('ask'); // ask | requests
  const [topics, setTopics] = useState([]);
  const [requestsData, setRequestsData] = useState({ incoming: [], my_requests: [], accepted_by_me: [] });
  const [wallet, setWallet] = useState({ balance: 0, earned_credits: 0, transactions: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Ask for Help form
  const [selectedTopic, setSelectedTopic] = useState('');
  const [customTopic, setCustomTopic] = useState('');
  const [subject, setSubject] = useState('General');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Accept & Schedule modal
  const [acceptTarget, setAcceptTarget] = useState(null);
  const [schedDate, setSchedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [schedSlot, setSchedSlot] = useState('18:00 - 18:45');

  // Wallet modals
  const [walletModal, setWalletModal] = useState(null); // 'purchase' | 'withdraw' | null
  const [creditAmount, setCreditAmount] = useState(50);
  const [payoutMethod, setPayoutMethod] = useState('UPI (student@upi)');

  // Active VC Room
  const [activeRoom, setActiveRoom] = useState(null); // { vc_code, request }
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [tipAmount, setTipAmount] = useState(25);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, rRes, wRes] = await Promise.all([
        api.vcGetTopics().catch(() => ({ topics: [] })),
        api.vcListRequests().catch(() => ({ incoming: [], my_requests: [], accepted_by_me: [] })),
        api.vcGetWallet().catch(() => ({ balance: 0, earned_credits: 0, transactions: [] })),
      ]);
      setTopics(tRes.topics || []);
      setRequestsData(rRes);
      setWallet(wRes);
      if (tRes.topics?.length && !selectedTopic) {
        setSelectedTopic(tRes.topics[0].topic);
        setSubject(tRes.topics[0].subject || 'General');
      }
    } catch (err) {
      setError(err.message || 'Failed to load Live VC.');
    } finally {
      setLoading(false);
    }
  }, [selectedTopic]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAskSubmit = async (e) => {
    e.preventDefault();
    const finalTopic = (customTopic.trim() || selectedTopic).trim();
    if (!finalTopic) return;
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const res = await api.vcCreateRequest({ topic: finalTopic, subject, description });
      setCustomTopic('');
      setDescription('');
      setNotice(
        res.notified_count > 0
          ? `Help request sent to ${res.notified_count} peer(s) who have "${finalTopic}" in their Document Library!`
          : `Help request posted for "${finalTopic}"! Any peer who can help can accept and send you a time slot.`,
      );
      await loadAll();
    } catch (err) {
      setError(err.message || 'Could not send help request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptSubmit = async (e) => {
    e.preventDefault();
    if (!acceptTarget) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await api.vcAcceptRequest(acceptTarget.id, {
        scheduled_date: schedDate,
        scheduled_slot: schedSlot,
      });
      setAcceptTarget(null);
      setNotice(`Accepted! VC Code ${res.request.vc_code} scheduled for ${schedDate} (${schedSlot}).`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Could not accept request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWalletAction = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (walletModal === 'purchase') {
        await api.vcPurchaseCredits(Number(creditAmount), payoutMethod);
        setNotice(`Purchased ${creditAmount} credits!`);
      } else if (walletModal === 'withdraw') {
        await api.vcWithdrawCredits(Number(creditAmount), payoutMethod);
        setNotice(`Withdrew ${creditAmount} earned credits to ${payoutMethod}!`);
      }
      setWalletModal(null);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Wallet transaction failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTipTeacher = async (requestId) => {
    setSubmitting(true);
    setError('');
    try {
      const res = await api.vcTipTeacher(requestId, Number(tipAmount));
      setNotice(`Awarded ${tipAmount} credits to your peer teacher!`);
      if (activeRoom) setActiveRoom({ ...activeRoom, request: res.request });
      await loadAll();
    } catch (err) {
      setError(err.message || 'Could not award credits.');
    } finally {
      setSubmitting(false);
    }
  };

  if (activeRoom) {
    return (
      <VcRoomView
        vcCode={activeRoom.vc_code}
        request={activeRoom.request}
        currentUser={user}
        tipAmount={tipAmount}
        setTipAmount={setTipAmount}
        onTipTeacher={handleTipTeacher}
        onLeave={() => { setActiveRoom(null); loadAll(); }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Credit Wallet */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-black flex items-center gap-2">
            <Video className="h-6 w-6 text-indigo-600" />
            Live VC · Peer Teaching & Doubt Rooms
          </h1>
          <p className="text-sm text-slate-600">
            Ask peers who studied the same topic for live 1-on-1 video, screen share & whiteboard help, or earn withdrawable credits by teaching.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-darkBorder bg-white px-4 py-2.5">
          <div className="pr-3 border-r border-slate-200">
            <div className="text-[10px] font-bold uppercase text-slate-500">Wallet Balance</div>
            <div className="text-base font-extrabold text-black flex items-center gap-1">
              <Coins className="h-4 w-4 text-amber-500" /> {wallet.balance} cr
            </div>
          </div>
          <div className="pr-3 border-r border-slate-200">
            <div className="text-[10px] font-bold uppercase text-slate-500">Earned (Withdrawable)</div>
            <div className="text-base font-extrabold text-emerald-700">{wallet.earned_credits} cr</div>
          </div>
          <button
            type="button"
            onClick={() => { setCreditAmount(50); setWalletModal('purchase'); }}
            className="inline-flex items-center gap-1 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white"
          >
            <PlusCircle className="h-3.5 w-3.5" /> Purchase Credits
          </button>
          <button
            type="button"
            onClick={() => { setCreditAmount(Math.min(50, wallet.earned_credits || 10)); setWalletModal('withdraw'); }}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"
          >
            <ArrowDownToLine className="h-3.5 w-3.5" /> Withdraw
          </button>
        </div>
      </div>

      {/* Quick Join by VC Code */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-darkBorder bg-white p-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('ask')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold border ${
              tab === 'ask' ? 'bg-ink text-white border-ink' : 'bg-white text-black border-darkBorder'
            }`}
          >
            <HelpCircle className="h-4 w-4" /> Ask for Help
          </button>
          <button
            type="button"
            onClick={() => setTab('requests')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold border ${
              tab === 'requests' ? 'bg-ink text-white border-ink' : 'bg-white text-black border-darkBorder'
            }`}
          >
            <Inbox className="h-4 w-4" /> Requests ({requestsData.incoming.length})
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!joinCodeInput.trim()) return;
            setActiveRoom({ vc_code: joinCodeInput.trim().toUpperCase(), request: null });
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={joinCodeInput}
            onChange={(e) => setJoinCodeInput(e.target.value)}
            placeholder="Enter VC Code (e.g. VC-AB12CD)"
            className="rounded-lg border border-darkBorder bg-white px-3 py-1.5 text-xs text-black uppercase"
          />
          <button type="submit" className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white">
            Join VC
          </button>
        </form>
      </div>

      {error && <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">{error}</div>}
      {notice && <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">{notice}</div>}

      {/* TAB 1: ASK FOR HELP */}
      {tab === 'ask' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={handleAskSubmit} className="rounded-2xl border border-darkBorder bg-white p-5 space-y-4">
            <h2 className="text-base font-bold text-black">Ask Peers for Help on a Topic</h2>
            <p className="text-xs text-slate-600">
              Your request is sent to all other students who have this same topic in their Document Library.
            </p>

            {topics.length > 0 && (
              <label className="block text-xs font-semibold text-black">
                Pick from your Document Library topics
                <select
                  value={selectedTopic}
                  onChange={(e) => {
                    setSelectedTopic(e.target.value);
                    const found = topics.find((t) => t.topic === e.target.value);
                    if (found) setSubject(found.subject);
                  }}
                  className="mt-1 block w-full rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black"
                >
                  {topics.map((t) => (
                    <option key={t.id} value={t.topic}>{t.topic} ({t.subject})</option>
                  ))}
                </select>
              </label>
            )}

            <label className="block text-xs font-semibold text-black">
              Or type a specific topic
              <input
                type="text"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="e.g., B+ Tree Splitting, Raft Consensus, Dynamic Programming"
                className="mt-1 block w-full rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black"
              />
            </label>

            <label className="block text-xs font-semibold text-black">
              Subject
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black"
              />
            </label>

            <label className="block text-xs font-semibold text-black">
              What do you need help with?
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the concept or problem you are stuck on..."
                className="mt-1 block w-full rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> {submitting ? 'Sending...' : 'Send Help Request'}
            </button>
          </form>

          {/* My Sent Requests */}
          <div className="rounded-2xl border border-darkBorder bg-white p-5 space-y-3">
            <h2 className="text-base font-bold text-black">My Sent Help Requests</h2>
            {loading ? (
              <p className="text-xs text-slate-500">Loading...</p>
            ) : requestsData.my_requests.length === 0 ? (
              <p className="text-xs text-slate-500">No help requests sent yet.</p>
            ) : (
              requestsData.my_requests.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-black">{r.topic}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      r.status === 'accepted' || r.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{r.description || r.subject}</p>
                  {r.vc_code ? (
                    <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-indigo-950">Accepted by {r.accepted_by_name}</p>
                        <p className="text-indigo-800 flex items-center gap-2 mt-0.5">
                          <Calendar className="h-3 w-3" /> {r.scheduled_date}
                          <Clock className="h-3 w-3 ml-1" /> {r.scheduled_slot}
                          <span className="font-mono font-bold ml-1">Code: {r.vc_code}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveRoom({ vc_code: r.vc_code, request: r })}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white"
                      >
                        Join VC Room
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">Waiting for a peer teacher to accept & send a time slot...</p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: REQUESTS (Incoming & Accepted Teaching Sessions) */}
      {tab === 'requests' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-darkBorder bg-white p-5 space-y-3">
            <h2 className="text-base font-bold text-black">Incoming Peer Help Requests</h2>
            {requestsData.incoming.length === 0 ? (
              <p className="text-xs text-slate-500">No open requests right now.</p>
            ) : (
              requestsData.incoming.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-black">{r.topic}</span>
                    {r.matched_library && (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        In Your Document Library
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">Asked by <strong>{r.requester_name}</strong> · {r.subject}</p>
                  {r.description && <p className="text-xs text-slate-700">{r.description}</p>}
                  <button
                    type="button"
                    onClick={() => setAcceptTarget(r)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Accept & Send Time Slot
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="rounded-2xl border border-darkBorder bg-white p-5 space-y-3">
            <h2 className="text-base font-bold text-black">My Scheduled Teaching VC Rooms</h2>
            {requestsData.accepted_by_me.length === 0 ? (
              <p className="text-xs text-slate-500">Accept a peer request to schedule a VC session and earn credits.</p>
            ) : (
              requestsData.accepted_by_me.map((r) => (
                <div key={r.id} className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs space-y-1">
                    <div className="text-sm font-bold text-black">{r.topic} · Student: {r.requester_name}</div>
                    <div className="text-slate-700">{r.scheduled_date} · {r.scheduled_slot} · Code: <strong className="font-mono">{r.vc_code}</strong></div>
                    {r.credits_awarded > 0 && (
                      <div className="text-emerald-700 font-bold">Earned +{r.credits_awarded} credits</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveRoom({ vc_code: r.vc_code, request: r })}
                    className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    Start / Join VC
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Recent Wallet Transactions */}
      {wallet.transactions?.length > 0 && (
        <div className="rounded-2xl border border-darkBorder bg-white p-5 space-y-2">
          <h3 className="text-sm font-bold text-black">Credit Wallet History</h3>
          <div className="divide-y divide-slate-100">
            {wallet.transactions.slice(0, 6).map((tx) => (
              <div key={tx.id} className="py-2 flex items-center justify-between text-xs">
                <span className="text-slate-700">{tx.description}</span>
                <span className={`font-bold ${tx.amount >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} cr
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Accept & Send Time Slot Modal */}
      {acceptTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleAcceptSubmit} className="w-full max-w-md rounded-2xl bg-white p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-black">Schedule VC for "{acceptTarget.topic}"</h3>
              <button type="button" onClick={() => setAcceptTarget(null)}><X className="h-4 w-4" /></button>
            </div>
            <label className="block text-xs font-semibold text-black">
              Free Date
              <input type="date" required value={schedDate} onChange={(e) => setSchedDate(e.target.value)} className="mt-1 block w-full rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black" />
            </label>
            <label className="block text-xs font-semibold text-black">
              Free Time Slot
              <input type="text" required value={schedSlot} onChange={(e) => setSchedSlot(e.target.value)} placeholder="e.g. 18:00 - 18:45" className="mt-1 block w-full rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black" />
            </label>
            <button type="submit" disabled={submitting} className="w-full rounded-xl bg-ink py-2.5 text-xs font-semibold text-white">
              {submitting ? 'Generating VC Code...' : 'Confirm Slot & Generate VC Code'}
            </button>
          </form>
        </div>
      )}

      {/* Purchase / Withdraw Credits Modal */}
      {walletModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleWalletAction} className="w-full max-w-md rounded-2xl bg-white p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-black">
                {walletModal === 'purchase' ? 'Purchase Study Credits' : 'Withdraw Teaching Side-Income'}
              </h3>
              <button type="button" onClick={() => setWalletModal(null)}><X className="h-4 w-4" /></button>
            </div>
            <label className="block text-xs font-semibold text-black">
              Credits Amount
              <input
                type="number"
                min="1"
                max="50000"
                required
                value={creditAmount}
                onChange={(e) => setCreditAmount(Number(e.target.value))}
                className="mt-1 block w-full rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black"
              />
            </label>
            <label className="block text-xs font-semibold text-black">
              {walletModal === 'purchase' ? 'Payment Method' : 'Payout UPI / Bank Account'}
              <input
                type="text"
                required
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black"
              />
            </label>
            <button type="submit" disabled={submitting} className="w-full rounded-xl bg-ink py-2.5 text-xs font-semibold text-white">
              {submitting ? 'Processing...' : walletModal === 'purchase' ? `Buy ${creditAmount} Credits` : `Withdraw ${creditAmount} Credits`}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Live VC Room (WebSocket Signaling + WebRTC Mic/Cam/Screen + Whiteboard)
// ---------------------------------------------------------------------------

function VcRoomView({ vcCode, request, currentUser, tipAmount, setTipAmount, onTipTeacher, onLeave }) {
  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [peersCount, setPeersCount] = useState(1);
  const [chatMsgs, setChatMsgs] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [wbTool, setWbTool] = useState('pen');
  const [wbColor, setWbColor] = useState('#0f172a');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const wsRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const lastPosRef = useRef(null);

  const sendWs = (payload) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const drawSegment = (x0, y0, x1, y1, color, width) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  const clearBoardLocal = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  useEffect(() => {
    clearBoardLocal();

    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    pc.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendWs({ type: 'webrtc-ice', candidate: event.candidate });
      }
    };

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/api/vc/ws/${encodeURIComponent(vcCode)}`);
    wsRef.current = ws;

    ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'peer-joined') {
          setPeersCount((c) => Math.max(2, msg.peers || c + 1));
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendWs({ type: 'webrtc-offer', offer });
        } else if (msg.type === 'peer-left') {
          setPeersCount(1);
        } else if (msg.type === 'webrtc-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.offer));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendWs({ type: 'webrtc-answer', answer });
        } else if (msg.type === 'webrtc-answer') {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.answer));
        } else if (msg.type === 'webrtc-ice' && msg.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        } else if (msg.type === 'wb-draw') {
          drawSegment(msg.x0, msg.y0, msg.x1, msg.y1, msg.color, msg.width);
        } else if (msg.type === 'wb-clear') {
          clearBoardLocal();
        } else if (msg.type === 'chat-msg') {
          setChatMsgs((prev) => [...prev, msg]);
        }
      } catch {
        // ignore malformed signaling
      }
    };

    return () => {
      ws.close();
      pc.close();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [vcCode]);

  const attachLocalStream = async (stream) => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = stream;
    if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    const pc = pcRef.current;
    if (pc) {
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendWs({ type: 'webrtc-offer', offer });
    }
  };

  const toggleMedia = async (nextMic, nextCam) => {
    if (!nextMic && !nextCam) {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      setMicOn(false);
      setCamOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: nextMic, video: nextCam });
      await attachLocalStream(stream);
      setMicOn(nextMic);
      setCamOn(nextCam);
      setScreenOn(false);
    } catch {
      alert('Could not access microphone/camera. Please allow browser permissions.');
    }
  };

  const toggleScreenShare = async () => {
    if (screenOn) {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      setScreenOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      await attachLocalStream(stream);
      setScreenOn(true);
      setCamOn(false);
    } catch {
      // user cancelled screen share
    }
  };

  const getWbPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvasRef.current.width) / rect.width,
      y: ((e.clientY - rect.top) * canvasRef.current.height) / rect.height,
    };
  };

  const isLearner = request && request.requester_id === currentUser?.id && request.accepted_by_id;

  return (
    <div className="space-y-4">
      {/* Top Room Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-darkBorder bg-slate-950 px-5 py-3 text-white">
        <div>
          <div className="text-xs font-mono text-emerald-400">LIVE VC ROOM · {vcCode}</div>
          <div className="text-sm font-bold">{request?.topic || 'Peer Study Session'} · <Users className="inline h-3.5 w-3.5" /> {peersCount} connected</div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => toggleMedia(!micOn, camOn)} className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5 ${micOn ? 'bg-emerald-600' : 'bg-slate-800'}`}>
            {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />} {micOn ? 'Mic On' : 'Mic Off'}
          </button>
          <button type="button" onClick={() => toggleMedia(micOn, !camOn)} className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5 ${camOn ? 'bg-emerald-600' : 'bg-slate-800'}`}>
            {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />} {camOn ? 'Cam On' : 'Cam Off'}
          </button>
          <button type="button" onClick={toggleScreenShare} className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5 ${screenOn ? 'bg-indigo-600' : 'bg-slate-800'}`}>
            {screenOn ? <MonitorOff className="h-4 w-4" /> : <Monitor className="h-4 w-4" />} {screenOn ? 'Stop Share' : 'Share Screen'}
          </button>
          <button type="button" onClick={onLeave} className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5">
            <PhoneOff className="h-4 w-4" /> Leave
          </button>
        </div>
      </div>

      {/* Video Streams + Award Credits */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-darkBorder bg-slate-900 p-3 space-y-3">
          <div className="text-[11px] font-bold uppercase text-slate-400">Video & Screen Feeds</div>
          <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-44 rounded-xl bg-black object-cover" />
          <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-32 rounded-xl bg-slate-950 object-cover" />

          {isLearner && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 space-y-2">
              <div className="text-xs font-bold text-amber-300">Award Credits to {request.accepted_by_name}</div>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="1"
                  max="10000"
                  value={tipAmount}
                  onChange={(e) => setTipAmount(Number(e.target.value))}
                  className="w-24 rounded-lg bg-white px-2.5 py-1.5 text-xs text-black"
                />
                <button
                  type="button"
                  onClick={() => onTipTeacher(request.id)}
                  className="flex-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-black"
                >
                  Give Credits
                </button>
              </div>
            </div>
          )}

          {/* Live Chat */}
          <div className="rounded-xl bg-slate-950 p-3 space-y-2">
            <div className="h-28 overflow-y-auto space-y-1 text-xs text-slate-200">
              {chatMsgs.map((m, i) => (
                <div key={i}><strong className="text-indigo-400">{m.sender}:</strong> {m.text}</div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatInput.trim()) return;
                const msg = { type: 'chat-msg', sender: currentUser?.name || 'Peer', text: chatInput.trim() };
                setChatMsgs((prev) => [...prev, msg]);
                sendWs(msg);
                setChatInput('');
              }}
              className="flex gap-1.5"
            >
              <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Chat..." className="flex-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-white" />
              <button type="submit" className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">Send</button>
            </form>
          </div>
        </div>

        {/* Collaborative Real-Time Whiteboard */}
        <div className="lg:col-span-2 rounded-2xl border border-darkBorder bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-black">Live Shared Whiteboard (Synced via WebSocket)</div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setWbTool('pen')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold border flex items-center gap-1 ${wbTool === 'pen' ? 'bg-ink text-white border-ink' : 'bg-white text-black border-darkBorder'}`}>
                <PenTool className="h-3.5 w-3.5" /> Pen
              </button>
              <button type="button" onClick={() => setWbTool('eraser')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold border flex items-center gap-1 ${wbTool === 'eraser' ? 'bg-ink text-white border-ink' : 'bg-white text-black border-darkBorder'}`}>
                <Eraser className="h-3.5 w-3.5" /> Eraser
              </button>
              <input type="color" value={wbColor} onChange={(e) => setWbColor(e.target.value)} className="h-7 w-8 rounded cursor-pointer" />
              <button
                type="button"
                onClick={() => { clearBoardLocal(); sendWs({ type: 'wb-clear' }); }}
                className="rounded-lg border border-darkBorder px-3 py-1.5 text-xs font-semibold text-black flex items-center gap-1"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            </div>
          </div>
          <canvas
            ref={canvasRef}
            width={820}
            height={480}
            onMouseDown={(e) => {
              drawingRef.current = true;
              lastPosRef.current = getWbPos(e);
            }}
            onMouseMove={(e) => {
              if (!drawingRef.current || !lastPosRef.current) return;
              const p = getWbPos(e);
              const color = wbTool === 'eraser' ? '#ffffff' : wbColor;
              const width = wbTool === 'eraser' ? 20 : 3;
              drawSegment(lastPosRef.current.x, lastPosRef.current.y, p.x, p.y, color, width);
              sendWs({ type: 'wb-draw', x0: lastPosRef.current.x, y0: lastPosRef.current.y, x1: p.x, y1: p.y, color, width });
              lastPosRef.current = p;
            }}
            onMouseUp={() => { drawingRef.current = false; lastPosRef.current = null; }}
            onMouseLeave={() => { drawingRef.current = false; lastPosRef.current = null; }}
            className="w-full rounded-xl border border-slate-200 bg-white cursor-crosshair"
          />
        </div>
      </div>
    </div>
  );
}
