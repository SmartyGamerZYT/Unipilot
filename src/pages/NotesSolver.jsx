import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  UploadCloud, FileText, Sparkles, CheckCircle2, Clock, RotateCw,
  HelpCircle, Layers, MessageSquare, Check, X, ArrowRight,
  BookOpen, RefreshCw, Brain, Trophy, AlertCircle
} from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';


function getLocalSmartContent(title, subject) {
  const t = `${title} ${subject}`.toLowerCase();
  if (t.includes('raft') || t.includes('consensus') || t.includes('distributed')) {
    return {
      summary: `Comprehensive analysis of ${title} in Distributed Systems: Explores consensus mechanisms across asynchronous network nodes under crash-recovery failure models. Details leader election quorums, randomized heartbeat timeouts, log matching properties, and split-brain resolution.`,
      key_takeaways: [
        'Leader election requires strict majority quorum (N/2 + 1) votes to ensure safety.',
        'Log entries flow strictly unidirectionally from Leader to Followers.',
        'Heartbeat RPCs prevent followers from triggering unnecessary elections.',
        'Log matching invariant: matching index and term guarantees identical prefix history.',
        'Log compaction and snapshotting prevent unbounded persistent storage growth.'
      ],
      formulas: [
        'Quorum Majority: Q >= floor(N / 2) + 1',
        'Fault Tolerance: f = floor((N - 1) / 2) node failures',
        'Randomized Timeout: Uniform(150ms, 300ms)'
      ],
      flashcards: [
        { id: 1, front: 'What is the primary role of Heartbeat RPCs in the Raft consensus protocol?', back: 'Maintains leader authority, prevents follower election timeouts, and syncs commitIndex.' },
        { id: 2, front: 'Why must election timeouts be randomized across nodes in consensus systems?', back: 'To break split-vote deadlocks where multiple candidates campaign at once and neither gets a majority.' },
        { id: 3, front: 'When is a log entry officially committed by the leader?', back: 'When it is successfully replicated across a strict majority of nodes and belongs to the current term.' },
        { id: 4, front: 'How does Raft resolve network partitions when the partition heals?', back: 'The minority partition leader steps down as follower upon seeing the higher term number from the majority cluster.' },
        { id: 5, front: 'What is the State Machine Safety property in distributed replication?', back: 'If any server applies an entry at index i to its state machine, no other server will ever apply a different entry at i.' }
      ],
      quiz: [
        { id: 1, question: 'In Raft consensus, what happens if an election results in a split vote?', options: ['The cluster crashes', 'Nodes wait for a randomized timeout and start a new election', 'The oldest node becomes leader', 'The client decides'], correct: 1, explanation: 'Randomized election timeouts ensure different nodes wake up at different intervals to prevent repeated split votes.' },
        { id: 2, question: 'What is the minimum number of nodes required to tolerate 2 simultaneous node failures?', options: ['3', '4', '5', '6'], correct: 2, explanation: 'Formula is 2f + 1. For f = 2, 2(2) + 1 = 5 nodes are needed for majority quorum.' },
        { id: 3, question: 'Which node in Raft initiates log replication?', options: ['Only the Leader', 'Any Candidate', 'Followers with highest term', 'Client applications'], correct: 0, explanation: 'All log writes flow unidirectionally from Leader to Followers.' },
        { id: 4, question: 'What is the purpose of Log Compaction (Snapshotting)?', options: ['To speed up network cards', 'To discard already committed log history from memory/disk', 'To encrypt messages', 'To compress images'], correct: 1, explanation: 'Without snapshotting, append-only logs grow indefinitely and deplete system storage.' },
        { id: 5, question: 'A Raft candidate successfully becomes Leader if it receives votes from:', options: ['All nodes unanimously', 'A strict majority (N/2 + 1) of nodes', 'At least 1 other node', 'The previous leader'], correct: 1, explanation: 'A candidate must collect votes from a strict majority quorum to transition to Leader state.' }
      ]
    };
  }

  if (t.includes('b-tree') || t.includes('btree') || t.includes('index') || t.includes('database') || t.includes('dbms')) {
    return {
      summary: `In-depth study of ${title} in Database Systems: Focuses on balanced multi-way indexing designed to minimize slow physical disk page I/O. Covers page fan-out, logarithmic search boundaries, node splitting/merging algorithms, and clustered vs secondary indexes.`,
      key_takeaways: [
        'B+ Trees store all actual record references exclusively in leaf nodes.',
        'Leaf nodes are linked in a bidirectional sequential list for high-speed range queries.',
        'High fan-out (B >= 100) keeps the tree height shallow (h <= 3 or 4) for millions of rows.',
        'Node splits occur at capacity (2M) and propagate median keys upward to the parent.',
        'Search, insert, and delete operations execute in guaranteed O(log N) time.'
      ],
      formulas: [
        'Fan-Out: B = PageSize / (KeySize + PointerSize)',
        'Tree Height: h <= ceil(log_(B/2) (N / 2))',
        'Disk I/O Cost: O(h) reads per lookup'
      ],
      flashcards: [
        { id: 1, front: 'Why are B+ Trees preferred over Binary Search Trees for relational databases?', back: 'B+ Trees have huge fan-out, keeping tree depth very low (3-4 levels) and requiring far fewer disk reads.' },
        { id: 2, front: 'How do B+ Trees optimize range queries like WHERE age BETWEEN 21 AND 35?', back: 'By finding the starting key (21) and traversing the leaf level linked list directly without re-traversing the tree.' },
        { id: 3, front: 'What is the difference between Clustered and Non-Clustered indexes?', back: 'Clustered index dictates the physical order of table rows on disk (only 1 per table); non-clustered stores separate lookup pointers.' },
        { id: 4, front: 'What triggers a node split in a B+ Tree?', back: 'When an insertion causes key count to exceed the node order capacity (M).' },
        { id: 5, front: 'What role does Write-Ahead Logging (WAL) play during index updates?', back: 'Ensures atomicity and durability by persisting log changes before flushing dirty index pages to disk.' }
      ],
      quiz: [
        { id: 1, question: 'Where are table data record pointers stored in a B+ Tree?', options: ['In root node only', 'Exclusively in leaf nodes', 'In all internal nodes', 'In RAM cache only'], correct: 1, explanation: 'In a B+ Tree, internal nodes strictly store routing keys; all actual record pointers are in leaf nodes.' },
        { id: 2, question: 'What is the time complexity of searching a key in a B+ Tree with N records?', options: ['O(N)', 'O(log N)', 'O(1)', 'O(N^2)'], correct: 1, explanation: 'Because B+ Trees remain height-balanced, lookup runs in logarithmic time O(log_B N).' },
        { id: 3, question: 'How many Clustered Indexes can exist per database table?', options: ['Unlimited', 'Exactly 1', 'As many as columns', 'Up to 16'], correct: 1, explanation: 'Table rows can only be physically sorted on disk in one single order, so only 1 clustered index is possible.' },
        { id: 4, question: 'What connects the leaf nodes in a B+ Tree?', options: ['Doubly linked list pointers', 'Hash buckets', 'Binary pointers', 'TCP sockets'], correct: 0, explanation: 'Doubly linked pointers connect leaf nodes horizontally for rapid sequential range scanning.' },
        { id: 5, question: 'Why does higher node fan-out improve database performance?', options: ['Reduces CPU power', 'Reduces tree height and physical disk block reads', 'Deletes duplicates', 'Enables faster compression'], correct: 1, explanation: 'High fan-out keeps tree height small, reducing expensive disk page fetches.' }
      ]
    };
  }

  return {
    summary: `Structured academic study breakdown of ${title} in ${subject}. Analyzes fundamental system principles, runtime complexity guarantees, practical engineering architectures, and key examination question patterns.`,
    key_takeaways: [
      `Foundational definitions and core mechanics governing ${title}.`,
      'Architectural trade-offs between performance, memory footprint, and reliability.',
      'Key design principles applied in production-grade software implementations.',
      'Critical edge conditions, failure recovery, and validation checkpoints.',
      'Primary evaluation criteria and problem formats for university examinations.'
    ],
    formulas: [
      'Time Complexity Benchmark: O(N log N) / O(log N)',
      'Throughput Efficiency: Output Units / Execution Time',
      'Resource Utilization: Used Capacity / Total Allocated'
    ],
    flashcards: [
      { id: 1, front: `What is the core definition and primary objective of ${title}?`, back: `It provides foundational abstractions in ${subject} to optimize performance, correctness, and resource utilization.` },
      { id: 2, front: `What key architectural trade-off must be analyzed for ${title}?`, back: 'Balancing execution speed and latency against memory consumption and system complexity.' },
      { id: 3, front: 'What is the primary bottleneck or failure mode in this domain?', back: 'Resource contention, unhandled edge cases under concurrency, and unoptimized I/O operations.' },
      { id: 4, front: 'How do engineers test and verify implementations of this topic?', back: 'Through unit testing, boundary analysis, stress benchmarks, and invariant assertion checks.' },
      { id: 5, front: 'What is the standard exam question format for this subject?', back: 'Deriving algorithm complexity, explaining state transitions, and contrasting benefits against alternative designs.' }
    ],
    quiz: [
      { id: 1, question: `What is the primary engineering motivation behind ${title}?`, options: ['To reduce computational overhead and ensure correctness', 'To delete all data', 'To bypass compilers', 'To increase memory usage'], correct: 0, explanation: 'Engineering systems optimize efficiency, robustness, and execution correctness.' },
      { id: 2, question: 'Which time complexity class represents optimal logarithmic scalability?', options: ['O(N^2)', 'O(log N)', 'O(2^N)', 'O(N!)'], correct: 1, explanation: 'Logarithmic O(log N) algorithms scale exceptionally well as input size grows.' },
      { id: 3, question: 'What is the best way to handle concurrent race conditions in system design?', options: ['Ignore them', 'Mutual exclusion synchronization and atomic primitives', 'Restart computer', 'Add sleep statements'], correct: 1, explanation: 'Mutexes, locks, and atomic operations prevent concurrent memory corruption.' },
      { id: 4, question: 'What step is crucial before deploying an implementation to production?', options: ['Boundary testing, profiling, and benchmarking', 'Deleting comments', 'Disabling logs', 'Hardcoding passwords'], correct: 0, explanation: 'Verification, stress testing, and profiling ensure production stability.' },
      { id: 5, question: 'In university academic evaluations, high marks are awarded for:', options: ['Clear conceptual diagrams, step-by-step logic, and complexity derivations', 'Short one-word answers', 'Copying question text', 'Leaving answers blank'], correct: 0, explanation: 'Structured reasoning, diagrams, and complexity analysis demonstrate mastery.' }
    ]
  };
}

export default function NotesSolver() {
  const navigate = useNavigate();
  const { addQuizResult } = useApp();
  const [activeTab, setActiveTab] = useState('summary');
  const [selectedDocId, setSelectedDocId] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSubject, setUploadSubject] = useState('');
  const fileInputRef = React.useRef(null);

  const [docs, setDocs] = useState(() => {
    try {
      const saved = localStorage.getItem('unipilot_notes_docs');
      return saved ? JSON.parse(saved) : [];
    } catch (e) { return []; }
  });

  const [docSummaries, setDocSummaries] = useState({});
  const [docCards, setDocCards] = useState({});
  const [docQuizzes, setDocQuizzes] = useState({});
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [isLoadingQuiz, setIsLoadingQuiz] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const [quizError, setQuizError] = useState('');

  const [flippedCards, setFlippedCards] = useState({});

  // Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);
  const [quizAttempts, setQuizAttempts] = useState([]);

  const activeDoc = docs.find(d => d.id === selectedDocId) || docs[0] || {
    id: 'placeholder', title: 'No document selected', subject: 'Upload a document to start', status: 'Ready'
  };

  const currentFlashcards = docCards[selectedDocId] || [
    { id: 1, front: 'Upload a document first to generate flashcards.', back: 'Use the Upload Notes button or drag-and-drop zone to add your study material.' }
  ];

  const currentQuiz = docQuizzes[selectedDocId] || null;

  const handleAnswerClick = (optIdx) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(optIdx);
    const question = currentQuiz?.[quizIndex];
    if (question) setQuizAttempts((prev) => [...prev, {
      question: question.question, selected: question.options?.[optIdx],
      answer: question.options?.[question.correct], correct: optIdx === question.correct,
      explanation: question.explanation || '', docTitle: activeDoc.title, subject: activeDoc.subject,
    }]);
    if (currentQuiz && optIdx === currentQuiz[quizIndex].correct) {
      setQuizScore(prev => prev + 1);
    }
  };

  const handleNextQuestion = () => {
    if (!currentQuiz) return;
    if (quizIndex < currentQuiz.length - 1) {
      setQuizIndex(prev => prev + 1);
      setSelectedAnswer(null);
    } else {
      setQuizFinished(true);
      // Save quiz result to dashboard
      const result = {
        id: Date.now(),
        docTitle: activeDoc.title,
        subject: activeDoc.subject,
        score: quizScore + (selectedAnswer === currentQuiz[quizIndex].correct ? 1 : 0),
        total: currentQuiz.length,
        percentage: Math.round(((quizScore + (selectedAnswer === currentQuiz[quizIndex].correct ? 1 : 0)) / currentQuiz.length) * 100),
        missedQuestions: [...quizAttempts, ...(selectedAnswer !== currentQuiz[quizIndex].correct ? [{ question: currentQuiz[quizIndex].question, selected: currentQuiz[quizIndex].options?.[selectedAnswer], answer: currentQuiz[quizIndex].options?.[currentQuiz[quizIndex].correct], correct: false, explanation: currentQuiz[quizIndex].explanation || '', docTitle: activeDoc.title, subject: activeDoc.subject }] : [])].filter((attempt) => !attempt.correct),
        completedAt: new Date().toLocaleString(),
        timestamp: Date.now()
      };
      addQuizResult(result);
    }
  };

  const resetQuiz = () => {
    setQuizIndex(0);
    setSelectedAnswer(null);
    setQuizScore(0);
    setQuizFinished(false);
    setQuizAttempts([]);
  };

  const handleFileUpload = async (files) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setIsUploading(true);
    try {
      const extracted = await api.extractNotesText(file);
      const newDoc = {
        id: `doc-${Date.now()}`,
        title: file.name.replace(/\.[^/.]+$/, ''),
        subject: uploadSubject.trim() || 'Uploaded Document',
        syllabusText: extracted.text || '',
        textTruncated: !!extracted.truncated,
        size: file.size < 1024 * 1024
          ? `${(file.size / 1024).toFixed(1)} KB`
          : `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
        pages: '—', status: 'Ready', uploadedAt: 'Just now'
      };
      setDocs(prev => {
        const updated = [newDoc, ...prev];
        try { localStorage.setItem('unipilot_notes_docs', JSON.stringify(updated)); } catch (e) {}
        return updated;
      });
      setSelectedDocId(newDoc.id);
    } catch (error) {
      setSummaryError(error.message || 'Could not read this document.');
    } finally { setIsUploading(false); }
  };

  const handleGenerateSummaryAI = async () => {
    setIsLoadingSummary(true);
    setSummaryError('');
    try {
      const res = await api.summarizeNotesAI(activeDoc.title, activeDoc.subject, activeDoc.syllabusText || '');
      if (res && res.summary && res.summary.length > 20) {
        setDocSummaries(prev => ({
          ...prev,
          [selectedDocId || activeDoc.id]: {
            summary: res.summary,
            key_takeaways: res.key_takeaways || [],
            formulas: res.formulas || []
          }
        }));
        return;
      }
      throw new Error('Local fallback');
    } catch (err) {
      const fb = getLocalSmartContent(activeDoc.title, activeDoc.subject);
      setDocSummaries(prev => ({
        ...prev,
        [selectedDocId || activeDoc.id]: {
          summary: fb.summary,
          key_takeaways: fb.key_takeaways,
          formulas: fb.formulas
        }
      }));
    } finally {
      setIsLoadingSummary(false);
    }
  };

  const handleGenerateCardsAI = async () => {
    setIsLoadingCards(true);
    try {
      const res = await api.getFlashcardsAI(activeDoc.title, activeDoc.subject, 6, activeDoc.syllabusText || '');
      const valid = (res?.flashcards || []).filter(c => c.front && c.back && !c.back.includes('failed'));
      if (valid.length > 0) {
        const cards = valid.map((c, i) => ({ id: i + 1, front: c.front, back: c.back }));
        setDocCards(prev => ({ ...prev, [selectedDocId || activeDoc.id]: cards }));
        try { localStorage.setItem('unipilot_notes_flashcards', JSON.stringify({ docTitle: activeDoc.title, subject: activeDoc.subject, cards })); } catch {}
        return;
      }
      throw new Error('Local fallback');
    } catch (err) {
      const fb = getLocalSmartContent(activeDoc.title, activeDoc.subject);
      setDocCards(prev => ({ ...prev, [selectedDocId || activeDoc.id]: fb.flashcards }));
    } finally {
      setIsLoadingCards(false);
    }
  };

  const handleGenerateQuizAI = async () => {
    setIsLoadingQuiz(true);
    setQuizError('');
    resetQuiz();
    try {
      const res = await api.generateQuizAI(activeDoc.title, activeDoc.subject, 5, activeDoc.syllabusText || '');
      const questions = (res?.questions || []).filter(q => q.question && q.options?.length);
      if (questions.length > 0) {
        setDocQuizzes(prev => ({ ...prev, [selectedDocId || activeDoc.id]: questions }));
        return;
      }
      throw new Error('The AI service returned no usable questions. A local practice quiz is available below.');
    } catch (err) {
      const fb = getLocalSmartContent(activeDoc.title, activeDoc.subject);
      setDocQuizzes(prev => ({ ...prev, [selectedDocId || activeDoc.id]: fb.quiz }));
      setQuizError(err?.message || 'AI quiz generation failed. A local practice quiz is available below.');
    } finally {
      setIsLoadingQuiz(false);
    }
  };

  const triggerFileInput = () => fileInputRef.current?.click();

  const docId = selectedDocId || activeDoc.id;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight">AI Notes & Doubt Solver</h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">
            AI-powered summaries, flashcards, and auto-generated practice quizzes from your course material.
          </p>
        </div>

        <input type="file" ref={fileInputRef} className="hidden"
          accept=".pdf,.docx,.pptx,.txt"
          onChange={(e) => handleFileUpload(e.target.files)} />
        <input value={uploadSubject} onChange={(e) => setUploadSubject(e.target.value)} placeholder="Course / subject (optional)" className="w-44 rounded-xl border border-darkBorder bg-white px-3 py-2 text-xs" aria-label="Course or subject for uploaded notes" />
        <button onClick={triggerFileInput} disabled={isUploading}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs shadow-glow-primary transition-all self-start sm:self-auto">
          <UploadCloud className="w-4 h-4" />
          <span>{isUploading ? 'Indexing...' : 'Upload Notes / Deck'}</span>
        </button>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Document Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-4 rounded-3xl bg-darkCard/80 border border-darkBorder/90">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
              Indexed Documents ({docs.length})
            </h3>

            <div className="space-y-2.5">
              {docs.map((doc) => (
                <div key={doc.id} onClick={() => { setSelectedDocId(doc.id); resetQuiz(); }}
                  className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                    (selectedDocId || (docs[0] && docs[0].id)) === doc.id
                      ? 'bg-indigo-50 border-indigo-300 shadow-sm'
                      : 'bg-darkBg/60 border-darkBorder/70 hover:border-slate-700'
                  }`}>
                  <div className="flex items-start gap-2.5">
                    <FileText className={`w-4 h-4 mt-0.5 shrink-0 ${
                      (selectedDocId || (docs[0] && docs[0].id)) === doc.id ? 'text-indigo-400' : 'text-slate-700'
                    }`} />
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-bold text-black truncate">{doc.title}</h4>
                      <p className="text-[11px] text-slate-700 mt-0.5">{doc.subject}</p>
                      <div className="mt-2 flex items-center justify-between text-[10px]">
                        <span className="text-slate-500">{doc.size}</span>
                        <span className={`px-2 py-0.5 rounded-full font-semibold ${
                          doc.status === 'Ready' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400 animate-pulse'
                        }`}>{doc.status}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Drag and Drop Zone */}
            <div onClick={triggerFileInput}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={(e) => { e.preventDefault(); e.stopPropagation(); handleFileUpload(e.dataTransfer.files); }}
              className="mt-4 border-2 border-dashed border-darkBorder/80 hover:border-indigo-500/40 rounded-2xl p-5 text-center cursor-pointer bg-darkBg/40 hover:bg-darkBg transition-all">
              <UploadCloud className="w-5 h-5 text-slate-700 mx-auto mb-1.5" />
              <p className="text-xs font-medium text-slate-300">Drop new syllabus or slides</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Supports PDF, DOCX, PPTX up to 50MB</p>
            </div>
          </div>
        </div>

        {/* Right Study Station */}
        <div className="lg:col-span-8 space-y-4">
          {docs.length === 0 ? (
            <div className="p-10 rounded-3xl bg-darkCard/80 border border-darkBorder shadow-xl text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mx-auto">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-black">No document selected</h3>
              <p className="text-xs text-slate-700 max-w-sm mx-auto">
                Upload your notes or slides to generate summaries, flashcards, and AI quizzes.
              </p>
              <button onClick={triggerFileInput}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-glow-primary transition-all">
                Upload Notes / Deck
              </button>
            </div>
          ) : (
            <>
              {/* Active Doc Header & Tabs */}
              <div className="p-5 rounded-3xl bg-darkCard/80 border border-darkBorder shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-darkBorder/70">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-black">{activeDoc.title}</h3>
                      <span className="text-xs text-slate-700">{activeDoc.subject}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => navigate('/chat', { state: { initialPrompt: `Ask a question about ${activeDoc.title}` } })}
                    className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-darkBg border border-indigo-500/30 hover:border-indigo-500 text-indigo-300 text-xs font-semibold transition-all self-start sm:self-auto">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Ask about this doc</span>
                  </button>
                </div>

                {/* Mode Switcher Tabs */}
                <div className="flex flex-wrap gap-2 pt-4">
                  {[
                    { id: 'summary', label: 'Summarize', icon: Sparkles },
                    { id: 'flashcards', label: 'Flashcards', icon: Layers },
                    { id: 'quiz', label: 'AI Quiz', icon: Brain },
                  ].map(tab => (
                    <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                        activeTab === tab.id ? 'bg-indigo-600 text-white shadow-glow-primary' : 'bg-slate-100 text-slate-700 hover:text-black font-bold'
                      }`}>
                      <tab.icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Tab 1: AI Summary */}
              {activeTab === 'summary' && (
                <div className="p-6 rounded-3xl bg-darkCard/90 border border-darkBorder/90 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">AI Summary</span>
                    <button onClick={handleGenerateSummaryAI} disabled={isLoadingSummary}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-all disabled:opacity-50">
                      <RefreshCw className={`w-3 h-3 ${isLoadingSummary ? 'animate-spin' : ''}`} />
                      <span>{isLoadingSummary ? 'Analyzing...' : 'Generate with AI'}</span>
                    </button>
                  </div>

                  {summaryError && (
                    <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {summaryError}
                    </div>
                  )}

                  {docSummaries[docId] ? (
                    <div className="space-y-4 text-xs sm:text-sm text-black leading-relaxed font-medium">
                      <p className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-black font-medium text-xs sm:text-sm leading-relaxed">
                        {docSummaries[docId].summary}
                      </p>
                      {docSummaries[docId].key_takeaways?.length > 0 && (
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                          <h4 className="font-bold text-black text-xs">Key Takeaways:</h4>
                          <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-800 font-medium">
                            {docSummaries[docId].key_takeaways.map((t, idx) => <li key={idx}>{t}</li>)}
                          </ul>
                        </div>
                      )}
                      {docSummaries[docId].formulas?.length > 0 && (
                        <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-950 font-medium">
                          <span className="text-[11px] font-bold text-indigo-900 font-bold uppercase">Formulas / Rules:</span>
                          <div className="mt-1 font-mono text-xs text-indigo-950 font-bold">{docSummaries[docId].formulas.join(' • ')}</div>
                        </div>
                      )}
                      <button onClick={() => setActiveTab('quiz')}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold hover:bg-emerald-600/30 transition-all">
                        <Brain className="w-3.5 h-3.5" /> Take AI Quiz on this topic
                      </button>
                    </div>
                  ) : (
                    <div className="text-center py-8 space-y-3">
                      <Sparkles className="w-10 h-10 text-slate-600 mx-auto" />
                      <p className="text-sm text-slate-700">Click "Generate with AI" to get a structured summary, key takeaways, and formulas for <strong className="text-slate-300">{activeDoc.title}</strong>.</p>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Flashcards */}
              {activeTab === 'flashcards' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-700">
                    <span>Click any card to flip between Question and Answer</span>
                    <button onClick={handleGenerateCardsAI} disabled={isLoadingCards}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-all disabled:opacity-50">
                      <RefreshCw className={`w-3 h-3 ${isLoadingCards ? 'animate-spin' : ''}`} />
                      <span>{isLoadingCards ? 'Generating...' : 'AI Generate Cards'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {currentFlashcards.map((card) => {
                      const isFlipped = flippedCards[card.id];
                      return (
                        <div key={card.id}
                          onClick={() => setFlippedCards({ ...flippedCards, [card.id]: !isFlipped })}
                          className="min-h-[170px] p-5 rounded-3xl bg-darkCard border border-darkBorder hover:border-indigo-500/50 cursor-pointer flex flex-col justify-between transition-all group shadow-md">
                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                            <span className="uppercase">Card #{card.id}</span>
                            <span className="text-indigo-400 group-hover:underline">{isFlipped ? 'Show Front' : 'Show Answer'}</span>
                          </div>
                          <div className="my-auto py-2">
                            {isFlipped ? (
                              <p className="text-xs sm:text-sm font-bold text-emerald-950 leading-relaxed bg-emerald-50 p-3 rounded-xl border border-emerald-300">{card.back}</p>
                            ) : (
                              <p className="text-xs sm:text-sm font-bold text-black leading-relaxed">{card.front}</p>
                            )}
                          </div>
                          <div className="pt-2 border-t border-darkBorder/40 flex items-center justify-between text-[10px] text-slate-500">
                            <span>{isFlipped ? ' Answer' : '? Question'}</span>
                            <RotateCw className="w-3 h-3 text-slate-700 group-hover:rotate-180 transition-transform" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tab 3: AI Quiz */}
              {activeTab === 'quiz' && (
                <div className="p-6 rounded-3xl bg-darkCard/90 border border-darkBorder/90">
                  {quizError && currentQuiz && (
                    <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-left text-xs text-amber-950">
                      <span className="flex min-w-0 items-start gap-2"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{quizError}</span>
                      <button type="button" onClick={handleGenerateQuizAI} disabled={isLoadingQuiz} className="shrink-0 rounded-lg border border-amber-400 px-3 py-1.5 font-semibold hover:bg-amber-100 disabled:opacity-50">{isLoadingQuiz ? 'Retrying…' : 'Retry AI quiz'}</button>
                    </div>
                  )}
                  {!currentQuiz ? (
                    <div className="text-center py-8 space-y-4">
                      <div className="w-14 h-14 rounded-2xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center text-violet-400 mx-auto">
                        <Brain className="w-7 h-7" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-black">AI-Generated Practice Quiz</h3>
                        <p className="text-xs text-slate-700 mt-1 max-w-sm mx-auto">
                          Generate a 5-question multiple-choice quiz based on the topic of <strong className="text-slate-300">{activeDoc.title}</strong>. Your score will be tracked on your dashboard.
                        </p>
                      </div>
                      {quizError && (
                        <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-left text-xs text-amber-950">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {quizError}
                        </div>
                      )}
                      <button onClick={handleGenerateQuizAI} disabled={isLoadingQuiz}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold text-sm shadow-lg transition-all">
                        {isLoadingQuiz ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        {isLoadingQuiz ? 'Generating Quiz...' : 'Generate AI Quiz'}
                      </button>
                    </div>
                  ) : !quizFinished ? (
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-darkBorder mb-4">
                        <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
                          Question {quizIndex + 1} of {currentQuiz.length}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-slate-700 font-mono">Score: {quizScore}</span>
                          <button onClick={() => { resetQuiz(); setDocQuizzes(prev => { const n = {...prev}; delete n[docId]; return n; }); }}
                            className="text-xs text-slate-500 hover:text-slate-300 transition-colors">New Quiz</button>
                        </div>
                      </div>

                      {/* Progress bar */}
                      <div className="h-1.5 w-full bg-darkBg rounded-full overflow-hidden mb-5">
                        <div className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                          style={{ width: `${((quizIndex) / currentQuiz.length) * 100}%` }} />
                      </div>

                      <h3 className="text-sm sm:text-base font-bold text-black mb-4">{currentQuiz[quizIndex].question}</h3>

                      <div className="space-y-2.5 mb-6">
                        {currentQuiz[quizIndex].options.map((opt, optIdx) => {
                          const isChosen = selectedAnswer === optIdx;
                          const isCorrect = optIdx === currentQuiz[quizIndex].correct;
                          let btnStyle = 'bg-white border-slate-200 text-slate-900 font-semibold hover:border-indigo-500 hover:bg-slate-50';
                          if (selectedAnswer !== null) {
                            if (isCorrect) btnStyle = 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold';
                            else if (isChosen) btnStyle = 'bg-rose-50 border-rose-400 text-rose-950 font-bold';
                          }
                          return (
                            <button key={optIdx} onClick={() => handleAnswerClick(optIdx)}
                              className={`w-full text-left p-3.5 rounded-2xl border text-xs sm:text-sm font-medium transition-all flex items-center justify-between ${btnStyle}`}>
                              <span>{opt}</span>
                              {selectedAnswer !== null && isCorrect && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                              {selectedAnswer !== null && isChosen && !isCorrect && <X className="w-4 h-4 text-rose-400 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>

                      {selectedAnswer !== null && (
                        <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-950 font-bold mb-4">
                          <strong>Explanation: </strong>{currentQuiz[quizIndex].explanation}
                        </div>
                      )}

                      <div className="flex justify-end">
                        <button onClick={handleNextQuestion} disabled={selectedAnswer === null}
                          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-semibold text-xs shadow-glow-primary transition-all flex items-center gap-2">
                          <span>{quizIndex === currentQuiz.length - 1 ? 'Finish & See Score' : 'Next Question'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-6 space-y-4">
                      <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-emerald-500/20 to-sky-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
                        <Trophy className="w-10 h-10" />
                      </div>
                      <div>
                        <h3 className="text-2xl font-bold text-black">
                          {quizScore}/{currentQuiz.length}
                        </h3>
                        <p className="text-sm font-semibold text-slate-300 mt-1">
                          {Math.round((quizScore / currentQuiz.length) * 100)}% Score
                        </p>
                        <p className="text-xs text-slate-700 max-w-sm mx-auto mt-2">
                          {Math.round((quizScore / currentQuiz.length) * 100) >= 80
                            ? ' Excellent! You have a strong grasp of this topic.'
                            : Math.round((quizScore / currentQuiz.length) * 100) >= 60
                              ? ' Good effort! Review the explanations to strengthen your understanding.'
                              : ' Keep studying! Go through the summary and try again.'}
                        </p>
                        <p className="text-[11px] text-emerald-400 mt-2"> Result saved to your dashboard</p>
                      </div>
                      <div className="flex items-center justify-center gap-3">
                        <button onClick={resetQuiz}
                          className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-500 transition-colors">
                          Retake Quiz
                        </button>
                        <button onClick={() => { resetQuiz(); setDocQuizzes(prev => { const n = {...prev}; delete n[docId]; return n; }); }}
                          className="px-5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold hover:bg-slate-700 transition-colors">
                          New Quiz
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
