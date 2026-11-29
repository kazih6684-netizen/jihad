import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  getDocFromServer,
  setDoc
} from 'firebase/firestore';
import {
  Search,
  Plus,
  LogOut,
  Copy,
  Check,
  User as UserIcon,
  Phone,
  Trash2,
  Edit3,
  X,
  Info,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Upload,
  Image as ImageIcon,
  FileDown,
  Loader2,
  ShieldCheck,
  RotateCcw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  StaffMember,
  StaffCategory,
  PaymentMethod,
  STAFF_CATEGORIES,
  PAYMENT_METHODS,
  AVATAR_ITEMS,
  BOY_AVATARS,
  GIRL_AVATARS,
  getStaffCartoonAvatar,
  isLikelyFemale
} from './types';
import { cn } from './lib/utils';
import { PinLockScreen } from './components/PinLockScreen';
import { PortalPinModal } from './components/PortalPinModal';
import { AdminSignature } from './components/AdminSignature';
import { exportStaffDirectoryPdf, exportStaffDirectoryImage } from './utils/pdfExport';

// Hardcoded Master Admin PIN
const ADMIN_PIN = '212650';
const ADMIN_STORAGE_KEY = 'unity_admin_pin_session';
const PORTAL_STORAGE_KEY = 'unity_portal_session_unlocked';

const FORMAL_CATEGORY_BN: Record<StaffCategory, { title: string; short: string }> = {
  'Senior Team Leader': { title: 'সিনিয়র টিম লিডার (STL)', short: 'STL' },
  'Team Leader': { title: 'টিম লিডার (TL)', short: 'TL' },
  'Senior Counselor': { title: 'সিনিয়র কাউন্সেলর (SC)', short: 'SC' },
  'Counselor': { title: 'কাউন্সেলর (Counselor)', short: 'CO' },
  'Teacher': { title: 'শিক্ষক (Teacher)', short: 'TR' },
  'Team Trainer': { title: 'টিম ট্রেইনার (TT)', short: 'TT' },
};

export default function App() {
  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    return localStorage.getItem(ADMIN_STORAGE_KEY) === 'authenticated';
  });
  const [portalUnlocked, setPortalUnlocked] = useState<boolean>(() => {
    return sessionStorage.getItem(PORTAL_STORAGE_KEY) === 'unlocked' || localStorage.getItem(ADMIN_STORAGE_KEY) === 'authenticated';
  });
  const [portalPin, setPortalPin] = useState<string>('1234');
  const [portalLogoUrl, setPortalLogoUrl] = useState<string>('');
  const [isPortalPinModalOpen, setIsPortalPinModalOpen] = useState(false);
  const [isLogoModalOpen, setIsLogoModalOpen] = useState(false);
  const [savingLogo, setSavingLogo] = useState(false);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [showNotice, setShowNotice] = useState(true);
  const [noticeContent, setNoticeContent] = useState(
    'আপনাদের নাম্বার এবং মেথড ঠিক আছে কিনা সবাই চেক করে দেখে নেন, এই তথ্যের মোতাবেকি আপনাদের স্যালারি দেওয়া হবে। ভুল থাকলে দ্রুত এডমিনকে জানান।'
  );

  // Modals
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isNoticeModalOpen, setIsNoticeModalOpen] = useState(false);

  // Selection states
  const [staffToDelete, setStaffToDelete] = useState<StaffMember | null>(null);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // PIN Input State
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [showPinText, setShowPinText] = useState(false);
  const pinInputRef = useRef<HTMLInputElement>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<StaffCategory>('Senior Team Leader');
  const [formMethod, setFormMethod] = useState<PaymentMethod>('bKash');
  const [formNumber, setFormNumber] = useState('');
  const [formPhotoUrl, setFormPhotoUrl] = useState('');
  const [showPhotoPresets, setShowPhotoPresets] = useState(false);
  const [avatarGenderFilter, setAvatarGenderFilter] = useState<'all' | 'boy' | 'girl'>('all');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [formNotice, setFormNotice] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // Staff avatar upload
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast('ছবির সাইজ ৫MB এর কম হতে হবে');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 240;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height = Math.round((height * MAX_SIZE) / width);
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width = Math.round((width * MAX_SIZE) / height);
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          setFormPhotoUrl(dataUrl);
          showToast('ছবি যুক্ত করা হয়েছে');
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Admin Portal Logo Upload (Compressed square logo saved in Firestore settings/branding)
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isAdmin) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast('লোগোর সাইজ ৫MB এর কম হতে হবে');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Center-crop square fit
        const scale = Math.max(size / img.width, size / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        ctx.drawImage(img, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);

        // Prefer PNG for crisp logos, fallback to JPEG if larger than 180KB
        let dataUrl = canvas.toDataURL('image/png');
        if (dataUrl.length > 180000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        }

        try {
          setSavingLogo(true);
          await setDoc(doc(db, 'settings', 'branding'), {
            logoUrl: dataUrl,
            updatedAt: serverTimestamp(),
          });
          setPortalLogoUrl(dataUrl);
          showToast('অফিসিয়াল লোগো সফলভাবে আপলোড হয়েছে');
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, 'settings/branding');
        } finally {
          setSavingLogo(false);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleResetLogo = async () => {
    if (!isAdmin) return;
    try {
      setSavingLogo(true);
      await setDoc(doc(db, 'settings', 'branding'), {
        logoUrl: '',
        updatedAt: serverTimestamp(),
      });
      setPortalLogoUrl('');
      showToast('ডিফল্ট লোগোতে ফিরিয়ে নেওয়া হয়েছে');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'settings/branding');
    } finally {
      setSavingLogo(false);
    }
  };

  useEffect(() => {
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch {
        // quiet fallback
      }
    };
    testConnection();
  }, []);

  // Real-time Staff Listener
  useEffect(() => {
    const q = query(collection(db, 'staff'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const staffList = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as StaffMember[];
      setStaff(staffList);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'staff');
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Real-time Notice Listener
  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, 'settings', 'notice'), (snapshot) => {
      if (snapshot.exists()) {
        setNoticeContent(snapshot.data().content);
      }
    });
    return unsubscribe;
  }, []);

  // Real-time Portal PIN Listener
  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, 'settings', 'portal_pin'), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (data?.pin) {
          setPortalPin(String(data.pin));
        }
      }
    });
    return unsubscribe;
  }, []);

  // Real-time Branding / Logo Listener
  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, 'settings', 'branding'), (snapshot) => {
      if (snapshot.exists()) {
        setPortalLogoUrl(snapshot.data()?.logoUrl || '');
      }
    });
    return unsubscribe;
  }, []);

  const handlePinSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (pinInput.trim() === ADMIN_PIN) {
      setIsAdmin(true);
      setPortalUnlocked(true);
      localStorage.setItem(ADMIN_STORAGE_KEY, 'authenticated');
      sessionStorage.setItem(PORTAL_STORAGE_KEY, 'unlocked');
      setIsPinModalOpen(false);
      setPinInput('');
      setPinError(false);
      showToast('স্বাগতম! এডমিন মোড সক্রিয় হয়েছে');
    } else {
      setPinError(true);
      setTimeout(() => setPinError(false), 1500);
    }
  };

  const handleLogout = () => {
    setIsAdmin(false);
    localStorage.removeItem(ADMIN_STORAGE_KEY);
    showToast('এডমিন মোড থেকে লগআউট করা হয়েছে');
  };

  const handlePortalUnlockSuccess = () => {
    setPortalUnlocked(true);
    sessionStorage.setItem(PORTAL_STORAGE_KEY, 'unlocked');
    showToast('স্বাগতম! পেমেন্ট পোর্টালে সফলভাবে প্রবেশ করেছেন');
  };

  const handlePortalLock = () => {
    setPortalUnlocked(false);
    sessionStorage.removeItem(PORTAL_STORAGE_KEY);
    showToast('পেমেন্ট পোর্টাল লক করা হয়েছে');
  };

  const [isExporting, setIsExporting] = useState<boolean>(false);

  const handleExportPdf = async () => {
    if (staff.length === 0) {
      showToast('ডাউনলোড করার মতো কোনো স্টাফ তথ্য নেই');
      return;
    }
    try {
      setIsExporting(true);
      showToast('অফিসিয়াল PDF ডকুমেন্ট তৈরি হচ্ছে...');
      await exportStaffDirectoryPdf(staff, portalLogoUrl);
      showToast('অফিসিয়াল PDF ডাউনলোড সম্পন্ন হয়েছে');
    } catch (err) {
      console.error('PDF error', err);
      showToast('PDF ডাউনলোডে সমস্যা হয়েছে');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportImage = async () => {
    if (staff.length === 0) {
      showToast('ডাউনলোড করার মতো কোনো স্টাফ তথ্য নেই');
      return;
    }
    try {
      setIsExporting(true);
      showToast('অফিসিয়াল HD ছবি তৈরি হচ্ছে...');
      await exportStaffDirectoryImage(staff, portalLogoUrl);
      showToast('অফিসিয়াল HD ছবি ডাউনলোড সম্পন্ন হয়েছে');
    } catch (err) {
      console.error('Image export error', err);
      showToast('ছবি ডাউনলোডে সমস্যা হয়েছে');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast(`নম্বর কপি করা হয়েছে: ${text}`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const resetForm = () => {
    setFormName('');
    setFormCategory('Senior Team Leader');
    setFormMethod('bKash');
    setFormNumber('');
    setFormPhotoUrl('');
    setShowPhotoPresets(false);
    setShowUrlInput(false);
    setEditingStaff(null);
  };

  const handleEdit = (s: StaffMember) => {
    setEditingStaff(s);
    setFormName(s.name);
    setFormCategory(s.category);
    setFormMethod(s.method);
    setFormNumber(s.number);
    setFormPhotoUrl(s.photoUrl || '');
    setShowPhotoPresets(false);
    setShowUrlInput(false);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    const staffData: Record<string, any> = {
      name: formName.trim(),
      category: formCategory,
      method: formMethod,
      number: formNumber.trim(),
    };

    if (formPhotoUrl.trim()) {
      staffData.photoUrl = formPhotoUrl.trim();
    } else {
      staffData.photoUrl = getStaffCartoonAvatar({ name: formName.trim() });
    }

    try {
      if (editingStaff) {
        await updateDoc(doc(db, 'staff', editingStaff.id), {
          ...staffData,
          updatedAt: serverTimestamp(),
        });
        showToast('স্টাফ তথ্য সফলভাবে আপডেট করা হয়েছে');
      } else {
        await addDoc(collection(db, 'staff'), {
          ...staffData,
          createdAt: serverTimestamp(),
          createdBy: 'admin_pin',
          order: 0,
        });
        showToast('নতুন স্টাফ যুক্ত করা হয়েছে');
      }
      setIsModalOpen(false);
      resetForm();
    } catch (error) {
      handleFirestoreError(error, editingStaff ? OperationType.UPDATE : OperationType.CREATE, 'staff');
    }
  };

  const handleDeleteClick = (s: StaffMember) => {
    setStaffToDelete(s);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!isAdmin || !staffToDelete) return;
    try {
      await deleteDoc(doc(db, 'staff', staffToDelete.id));
      setIsDeleteModalOpen(false);
      showToast(`${staffToDelete.name} মুছে ফেলা হয়েছে`);
      setStaffToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `staff/${staffToDelete.id}`);
    }
  };

  const handleUpdateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    try {
      await setDoc(doc(db, 'settings', 'notice'), {
        content: formNotice.trim(),
        updatedAt: serverTimestamp()
      });
      setIsNoticeModalOpen(false);
      showToast('নোটিশ আপডেট সম্পন্ন হয়েছে');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'settings/notice');
    }
  };

  const filteredStaff = useMemo(() => {
    return staff.filter(s => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || s.name.toLowerCase().includes(q) || s.number.includes(q);
      const matchesCategory = selectedCategory === 'All' || s.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [staff, searchQuery, selectedCategory]);

  const groupedStaff = useMemo(() => {
    const groups: Record<StaffCategory, StaffMember[]> = {
      'Senior Team Leader': [],
      'Team Leader': [],
      'Senior Counselor': [],
      'Counselor': [],
      'Teacher': [],
      'Team Trainer': [],
    };
    filteredStaff.forEach(s => {
      if (groups[s.category]) {
        groups[s.category].push(s);
      }
    });
    return groups;
  }, [filteredStaff]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: staff.length };
    STAFF_CATEGORIES.forEach(cat => {
      counts[cat] = staff.filter(s => s.category === cat).length;
    });
    return counts;
  }, [staff]);

  // High-grade authoritative brand badge styles for payment methods
  const methodStyles: Record<PaymentMethod, {
    badge: string;
    numberBox: string;
  }> = {
    bKash: {
      badge: 'bg-[#d81b60] text-white shadow-2xs',
      numberBox: 'bg-pink-50/40 border-pink-200/70 text-slate-900',
    },
    Nagad: {
      badge: 'bg-[#ea580c] text-white shadow-2xs',
      numberBox: 'bg-orange-50/40 border-orange-200/70 text-slate-900',
    },
    Rocket: {
      badge: 'bg-[#7c3aed] text-white shadow-2xs',
      numberBox: 'bg-purple-50/40 border-purple-200/70 text-slate-900',
    },
    Upay: {
      badge: 'bg-[#ca8a04] text-white shadow-2xs',
      numberBox: 'bg-amber-50/40 border-amber-200/70 text-slate-900',
    },
  };

  const categoryBanglaNum: Record<StaffCategory, string> = {
    'Senior Team Leader': '০১',
    'Team Leader': '০২',
    'Senior Counselor': '০৩',
    'Counselor': '০৪',
    'Teacher': '০৫',
    'Team Trainer': '০৬',
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f4f6fa] flex flex-col items-center justify-center gap-3">
        <Loader2 size={28} className="animate-spin text-[#0F172A]" />
        <p className="text-xs font-semibold text-slate-600">তথ্য লোড হচ্ছে...</p>
      </div>
    );
  }

  // 1. PIN Lock Screen Gate
  if (!portalUnlocked && !isAdmin) {
    return (
      <>
        <PinLockScreen
          correctPin={portalPin}
          logoUrl={portalLogoUrl}
          onSuccess={handlePortalUnlockSuccess}
          onAdminLoginClick={() => {
            setPinInput('');
            setPinError(false);
            setIsPinModalOpen(true);
            setTimeout(() => pinInputRef.current?.focus(), 150);
          }}
        />

        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 border border-slate-700"
            >
              <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
              <span className="whitespace-nowrap">{toastMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Admin Login Modal from Lock Screen */}
        <AnimatePresence>
          {isPinModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsPinModalOpen(false)}
                className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.97, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 8 }}
                className={cn(
                  "relative bg-white w-full max-w-xs rounded-2xl shadow-xl p-6 border border-slate-200 transition-all",
                  pinError && "animate-shake border-red-400 ring-2 ring-red-100"
                )}
              >
                <div className="text-center space-y-2 mb-5">
                  <div className="w-11 h-11 rounded-xl bg-[#0F172A] text-white flex items-center justify-center mx-auto">
                    <Lock size={19} />
                  </div>
                  <h3 className="font-bold text-base text-slate-900">এডমিন লগইন</h3>
                  <p className="text-xs text-slate-500 font-medium">
                    পরিচালনা প্যানেলে প্রবেশের জন্য ৬ সংখ্যার পিন কোড দিন
                  </p>
                </div>

                <form onSubmit={handlePinSubmit} className="space-y-3.5">
                  <div className="relative">
                    <input
                      ref={pinInputRef}
                      id="admin-pin-field"
                      type={showPinText ? 'text' : 'password'}
                      maxLength={10}
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value);
                        if (pinError) setPinError(false);
                      }}
                      placeholder="Admin PIN"
                      className="w-full h-11 bg-slate-50 border border-slate-200 focus:border-[#0F172A] focus:bg-white rounded-xl px-3 pr-10 text-center text-base tracking-widest font-mono tabular-nums font-bold outline-none transition-colors"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowPinText(!showPinText)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label="পিন দেখুন"
                    >
                      {showPinText ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>

                  {pinError && (
                    <div className="flex items-center justify-center gap-1.5 text-red-600 text-xs font-semibold">
                      <AlertCircle size={14} />
                      <span>ভুল পিন কোড! সঠিক পিন দিন।</span>
                    </div>
                  )}

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsPinModalOpen(false)}
                      className="flex-1 min-h-[42px] bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                    >
                      বাতিল
                    </button>
                    <button
                      id="submit-pin-btn"
                      type="submit"
                      className="flex-1 min-h-[42px] bg-[#0F172A] hover:bg-[#1E3A8A] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                    >
                      লগইন
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f6fa] text-slate-900 selection:bg-slate-200 font-sans flex flex-col">

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 border border-slate-700"
          >
            <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
            <span className="whitespace-nowrap">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Formal Sticky Top Header */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/90 sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left: Circular Logo + UNITY EARNING + E-Learning Platform */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => { if (isAdmin) setIsLogoModalOpen(true); }}
              className={cn(
                "w-10 h-10 rounded-full overflow-hidden border border-slate-300 flex items-center justify-center shrink-0 transition-transform",
                portalLogoUrl ? "bg-white" : "bg-[#0F172A] text-white",
                isAdmin ? "cursor-pointer hover:ring-2 hover:ring-[#1E3A8A]/30" : "cursor-default"
              )}
              title={isAdmin ? 'লোগো পরিবর্তন করুন' : 'Unity Earning Logo'}
            >
              {portalLogoUrl ? (
                <img
                  src={portalLogoUrl}
                  alt="Unity Earning Logo"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-extrabold text-xs tracking-wider">UE</span>
              )}
            </button>

            <div className="min-w-0">
              <span className="block font-extrabold text-sm sm:text-base text-slate-900 tracking-tight leading-none whitespace-nowrap">
                UNITY EARNING
              </span>
              <span className="block text-[10px] sm:text-[11px] font-semibold text-slate-500 tracking-wide mt-1 leading-none whitespace-nowrap">
                E-Learning Platform
              </span>
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {isAdmin ? (
              <>
                <button
                  id="add-staff-btn"
                  onClick={() => { resetForm(); setIsModalOpen(true); }}
                  className="min-h-[38px] px-3 sm:px-3.5 rounded-lg bg-[#0F172A] hover:bg-[#1E3A8A] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="নতুন স্টাফ যুক্ত করুন"
                >
                  <Plus size={15} />
                  <span>যুক্ত করুন</span>
                </button>

                <button
                  id="logout-btn"
                  onClick={handleLogout}
                  className="min-h-[38px] min-w-[38px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 text-slate-600 hover:text-red-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  title="এডমিন লগআউট"
                  aria-label="এডমিন লগআউট"
                >
                  <LogOut size={15} />
                  <span className="hidden sm:inline">লগআউট</span>
                </button>
              </>
            ) : (
              <button
                id="admin-login-btn"
                onClick={() => {
                  setPinInput('');
                  setPinError(false);
                  setIsPinModalOpen(true);
                  setTimeout(() => pinInputRef.current?.focus(), 150);
                }}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#0F172A] hover:bg-[#1E3A8A] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <KeyRound size={14} />
                <span>এডমিন</span>
              </button>
            )}

            <button
              id="lock-portal-header-btn"
              onClick={handlePortalLock}
              className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="পোর্টাল লক করুন"
              aria-label="পোর্টাল লক করুন"
            >
              <Lock size={15} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">

        {/* Admin Executive Export & Branding Toolbar (Admin-Only) */}
        {isAdmin && (
          <section className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.04)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-[#1E3A8A] shrink-0" />
                <h2 className="text-sm font-bold text-slate-900">
                  অ্যাডমিন কন্ট্রোল ও অফিশিয়াল ডকুমেন্ট এক্সপোর্ট
                </h2>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                প্রতিষ্ঠানের লোগো আপলোড, পোর্টাল পিন পরিবর্তন এবং HD ছবি ও PDF ডাউনলোড
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                id="upload-logo-btn"
                onClick={() => setIsLogoModalOpen(true)}
                className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                title="গোল অফিসিয়াল লোগো আপলোড বা পরিবর্তন করুন"
              >
                <Upload size={14} className="text-[#1E3A8A]" />
                <span>লোগো আপলোড</span>
              </button>

              <button
                id="portal-pin-settings-btn"
                onClick={() => setIsPortalPinModalOpen(true)}
                className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                title="৪ ডিজিটের পোর্টাল এক্সেস পিন পরিবর্তন করুন"
              >
                <KeyRound size={14} className="text-slate-600" />
                <span>পিন:</span>
                <span className="font-mono tabular-nums font-bold text-slate-900">{portalPin}</span>
              </button>

              <button
                id="download-phone-frame-image-btn"
                onClick={handleExportImage}
                disabled={isExporting}
                className="flex-1 sm:flex-initial min-h-[42px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                title="অফিসিয়াল HD ছবি (PNG) ডাউনলোড করুন"
              >
                {isExporting ? <Loader2 size={15} className="animate-spin" /> : <ImageIcon size={15} className="text-[#1E3A8A]" />}
                <span>ছবি ডাউনলোড</span>
              </button>

              <button
                id="download-phone-frame-pdf-btn"
                onClick={handleExportPdf}
                disabled={isExporting}
                className="flex-1 sm:flex-initial min-h-[42px] px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E3A8A] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                title="অফিসিয়াল PDF ডকুমেন্ট ডাউনলোড করুন"
              >
                {isExporting ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />}
                <span>PDF ডাউনলোড</span>
              </button>
            </div>
          </section>
        )}

        {/* Formal Notice Banner */}
        <AnimatePresence>
          {showNotice && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="bg-amber-50/85 border border-amber-200/90 rounded-2xl p-4 relative shadow-2xs"
            >
              <div className="flex items-start gap-3 pr-8">
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                  <Info size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 mb-1">
                    <span className="text-amber-950 font-bold text-xs">
                      জরুরি নোটিশ
                    </span>
                    {isAdmin && (
                      <button
                        id="edit-notice-btn"
                        onClick={() => { setFormNotice(noticeContent); setIsNoticeModalOpen(true); }}
                        className="text-amber-800 hover:text-amber-950 bg-amber-100 hover:bg-amber-200/80 text-[11px] font-semibold px-2 py-0.5 rounded-md transition-colors flex items-center gap-1 cursor-pointer"
                        title="নোটিশ এডিট করুন"
                      >
                        <Edit3 size={11} />
                        <span>সম্পাদনা</span>
                      </button>
                    )}
                  </div>
                  <p className="text-amber-950/90 text-xs sm:text-[13px] leading-relaxed font-medium">
                    {noticeContent}
                  </p>
                </div>
                <button
                  onClick={() => setShowNotice(false)}
                  className="absolute top-3 right-3 min-w-[32px] min-h-[32px] flex items-center justify-center text-amber-700 hover:text-amber-950 hover:bg-amber-100 rounded-lg transition-colors cursor-pointer"
                  title="বন্ধ করুন"
                  aria-label="নোটিশ বন্ধ করুন"
                >
                  <X size={15} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Search & Category Filter Card */}
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.04)] p-3.5 sm:p-4 space-y-3">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              id="staff-search-input"
              type="text"
              placeholder="স্টাফের নাম বা মোবাইল নম্বর দিয়ে খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-[#1E3A8A] focus:bg-white rounded-xl pl-10 pr-10 text-xs sm:text-sm font-medium text-slate-900 outline-none transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                aria-label="সার্চ মুছুন"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              onClick={() => setSelectedCategory('All')}
              className={cn(
                "min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 shrink-0 border cursor-pointer",
                selectedCategory === 'All'
                  ? "bg-[#0F172A] text-white border-[#0F172A]"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              )}
            >
              <span>সকল পদবী</span>
              <span className={cn(
                "font-mono tabular-nums text-[11px]",
                selectedCategory === 'All' ? "text-slate-300" : "text-slate-400"
              )}>
                ({categoryCounts['All'] || 0})
              </span>
            </button>

            {STAFF_CATEGORIES.map(cat => {
              const count = categoryCounts[cat] || 0;
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 shrink-0 border cursor-pointer",
                    isSelected
                      ? "bg-[#0F172A] text-white border-[#0F172A]"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  )}
                >
                  <span>{cat}</span>
                  <span className={cn(
                    "font-mono tabular-nums text-[11px]",
                    isSelected ? "text-slate-300" : "text-slate-400"
                  )}>
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Directory Listings */}
        {filteredStaff.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2.5">
            <div className="w-11 h-11 bg-slate-100 text-slate-500 rounded-xl flex items-center justify-center mx-auto">
              <Search size={20} />
            </div>
            <h3 className="font-bold text-sm text-slate-900">কোনো তথ্য পাওয়া যায়নি</h3>
            <p className="text-xs text-slate-500 max-w-xs mx-auto">
              "{searchQuery}" এর সাথে মিলে এমন কোনো নাম বা নম্বর খুঁজে পাওয়া যায়নি।
            </p>
            <button
              onClick={() => { setSearchQuery(''); setSelectedCategory('All'); }}
              className="mt-1 inline-flex items-center justify-center min-h-[40px] px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer transition-colors"
            >
              ফিল্টার রিসেট করুন
            </button>
          </div>
        ) : (
          <div className="space-y-7">
            {STAFF_CATEGORIES.map((category) => {
              const members = groupedStaff[category];
              if (members.length === 0) return null;

              return (
                <section key={category} className="space-y-3">
                  {/* Formal Section Header */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono tabular-nums text-xs font-bold text-white bg-[#0F172A] px-2.5 py-1 rounded-md shrink-0">
                        {categoryBanglaNum[category]}
                      </span>
                      <h2 className="font-bold text-sm sm:text-base text-slate-900 tracking-tight truncate">
                        {FORMAL_CATEGORY_BN[category]?.title || category}
                      </h2>
                    </div>
                    <span className="text-xs font-semibold text-slate-500 tabular-nums-strict whitespace-nowrap shrink-0">
                      {members.length} জন
                    </span>
                  </div>

                  {/* Staff Cards Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <AnimatePresence mode="popLayout">
                      {members.map((s) => {
                        const mStyle = methodStyles[s.method] || methodStyles.bKash;
                        const isCopied = copiedId === s.id;

                        return (
                          <motion.div
                            key={s.id}
                            layout
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.98 }}
                            transition={{ duration: 0.14 }}
                            className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.05)] hover:shadow-[0_6px_18px_rgba(15,23,42,0.08)] hover:border-slate-300 transition-all flex items-center justify-between gap-3"
                          >
                            {/* Left: Circular Avatar + Name + Number neatly below Name */}
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <img
                                src={getStaffCartoonAvatar(s)}
                                alt={s.name}
                                referrerPolicy="no-referrer"
                                className="w-12 h-12 sm:w-13 sm:h-13 rounded-full object-cover border-2 border-slate-100 ring-1 ring-slate-200 bg-slate-100 shrink-0"
                                onError={(e) => {
                                  e.currentTarget.src = isLikelyFemale(s.name) ? '/avatars/girl_1.jpg' : '/avatars/boy_1.jpg';
                                }}
                              />

                              <div className="min-w-0 flex-1">
                                <h3 className="font-bold text-sm sm:text-[15px] text-slate-900 truncate leading-snug">
                                  {s.name}
                                </h3>

                                <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                                  <div className={cn(
                                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono tabular-nums text-xs sm:text-[13px] font-bold tracking-wide max-w-full",
                                    mStyle.numberBox
                                  )}>
                                    <Phone size={12} className="text-slate-500 shrink-0" />
                                    <span className="truncate">{s.number}</span>
                                  </div>

                                  {isAdmin && (
                                    <div className="inline-flex items-center gap-0.5">
                                      <button
                                        onClick={() => handleEdit(s)}
                                        className="min-w-[30px] min-h-[30px] flex items-center justify-center text-slate-400 hover:text-[#1E3A8A] hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                                        title="তথ্য সংশোধন"
                                        aria-label="তথ্য সংশোধন"
                                      >
                                        <Edit3 size={13} />
                                      </button>
                                      <button
                                        onClick={() => handleDeleteClick(s)}
                                        className="min-w-[30px] min-h-[30px] flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                        title="মুছে ফেলুন"
                                        aria-label="মুছে ফেলুন"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Right Column: High-Grade Payment Method directly above Copy Button */}
                            <div className="flex flex-col items-end justify-center gap-1.5 shrink-0">
                              <span className={cn(
                                "px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider leading-tight select-none",
                                mStyle.badge
                              )}>
                                {s.method}
                              </span>

                              <button
                                onClick={() => handleCopy(s.id, s.number)}
                                className={cn(
                                  "min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors border flex items-center gap-1.5 cursor-pointer whitespace-nowrap",
                                  isCopied
                                    ? "bg-emerald-700 text-white border-emerald-700"
                                    : "bg-slate-50 hover:bg-[#0F172A] text-slate-700 hover:text-white border-slate-200 hover:border-[#0F172A]"
                                )}
                                title="নম্বর কপি করুন"
                              >
                                {isCopied ? <Check size={13} strokeWidth={2.5} /> : <Copy size={13} />}
                                <span>{isCopied ? 'কপি হয়েছে' : 'কপি'}</span>
                              </button>
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      {/* Formal Institutional Footer with Admin Approval & Flowing Signature */}
      <footer className="mt-10 border-t border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-7 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className={cn(
              "w-10 h-10 rounded-full overflow-hidden border border-slate-200 flex items-center justify-center shrink-0",
              portalLogoUrl ? "bg-white" : "bg-[#0F172A] text-white"
            )}>
              {portalLogoUrl ? (
                <img
                  src={portalLogoUrl}
                  alt="Unity Earning Logo"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-extrabold text-xs tracking-wider">UE</span>
              )}
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-900 tracking-tight leading-none">UNITY EARNING</p>
              <p className="text-[11px] font-semibold text-slate-500 mt-1">
                E-Learning Platform · © {new Date().getFullYear()} All rights reserved.
              </p>
            </div>
          </div>

          {/* Admin Identification First ("Jihadul Islam"), Then Authentic Flowing Signature */}
          <div className="w-full sm:w-auto sm:text-right border-t sm:border-t-0 pt-4 sm:pt-0 border-slate-100 flex flex-col sm:items-end">
            <p className="text-[10px] font-bold tracking-wider uppercase text-slate-500">
              Approved by Admin
            </p>
            <p className="text-sm font-extrabold text-slate-900 mt-0.5">
              Jihadul Islam
            </p>
            <AdminSignature className="w-44 h-11 mt-1" />
            <div className="w-44 border-t border-slate-300 mt-0.5 pt-1 sm:text-right">
              <p className="text-[10px] font-semibold text-slate-500">
                Authorized Signature
              </p>
            </div>
          </div>
        </div>
      </footer>

      {/* ----------------- MODALS ----------------- */}

      {/* 1. Admin PIN Login Modal */}
      <AnimatePresence>
        {isPinModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPinModalOpen(false)}
              className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              className={cn(
                "relative bg-white w-full max-w-xs rounded-2xl shadow-xl p-6 border border-slate-200 transition-all",
                pinError && "animate-shake border-red-400 ring-2 ring-red-100"
              )}
            >
              <div className="text-center space-y-2 mb-5">
                <div className="w-11 h-11 bg-[#0F172A] text-white rounded-xl flex items-center justify-center mx-auto">
                  <Lock size={19} />
                </div>
                <h3 className="font-bold text-base text-slate-900">এডমিন পিন প্রবেশ করান</h3>
                <p className="text-xs text-slate-500 font-medium">
                  পরিচালনা প্যানেলে প্রবেশের জন্য নির্ধারিত ৬ সংখ্যার পিন কোড দিন
                </p>
              </div>

              <form onSubmit={handlePinSubmit} className="space-y-3.5">
                <div className="relative">
                  <input
                    ref={pinInputRef}
                    id="admin-pin-field"
                    type={showPinText ? 'text' : 'password'}
                    maxLength={10}
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      if (pinError) setPinError(false);
                    }}
                    placeholder="PIN Code"
                    className="w-full h-11 bg-slate-50 border border-slate-200 focus:border-[#0F172A] focus:bg-white rounded-xl px-3 pr-10 text-center text-base tracking-widest font-mono tabular-nums font-bold outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPinText(!showPinText)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label="পিন দেখুন"
                  >
                    {showPinText ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {pinError && (
                  <div className="flex items-center justify-center gap-1.5 text-red-600 text-xs font-semibold">
                    <AlertCircle size={14} />
                    <span>ভুল পিন কোড! সঠিক পিন দিন।</span>
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsPinModalOpen(false)}
                    className="flex-1 min-h-[42px] bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    id="submit-pin-btn"
                    type="submit"
                    className="flex-1 min-h-[42px] bg-[#0F172A] hover:bg-[#1E3A8A] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    লগইন করুন
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 2. Add / Edit Staff Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 10 }}
              className="relative bg-white w-full max-w-md max-h-[90vh] flex flex-col rounded-2xl shadow-xl overflow-hidden border border-slate-200"
            >
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 bg-[#0F172A] text-white rounded-lg flex items-center justify-center">
                    {editingStaff ? <Edit3 size={15} /> : <Plus size={15} />}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {editingStaff ? 'স্টাফ তথ্য পরিবর্তন' : 'নতুন স্টাফ যুক্তকরণ'}
                  </h3>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg cursor-pointer transition-colors"
                  aria-label="বন্ধ করুন"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
                {/* Profile Picture Selector Section */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      প্রোফাইল ছবি / অবতার
                    </label>
                    {formPhotoUrl && (
                      <button
                        type="button"
                        onClick={() => setFormPhotoUrl('')}
                        className="text-xs text-red-600 hover:text-red-700 font-semibold hover:underline cursor-pointer"
                      >
                        ছবি রিমুভ
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="relative shrink-0">
                      {formPhotoUrl ? (
                        <div className="relative">
                          <img
                            src={formPhotoUrl}
                            alt="Preview"
                            className="w-14 h-14 rounded-full object-cover border border-slate-300"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => setFormPhotoUrl('')}
                            className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full p-0.5 shadow-xs hover:bg-red-700 cursor-pointer"
                            title="মুছে ফেলুন"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : formName.trim() ? (
                        <div className="relative">
                          <img
                            src={getStaffCartoonAvatar({ name: formName.trim() })}
                            alt="Auto Assigned"
                            className="w-14 h-14 rounded-full object-cover border border-slate-300"
                          />
                          <span className="block text-center text-[10px] text-slate-500 font-semibold mt-1">
                            অটো অবতার
                          </span>
                        </div>
                      ) : (
                        <div className="w-14 h-14 rounded-full bg-white border border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400">
                          <UserIcon size={20} />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 flex flex-wrap gap-1.5">
                      <input
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[34px] flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Upload size={13} className="text-slate-600" />
                        <span>আপলোড</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowPhotoPresets(!showPhotoPresets);
                          setShowUrlInput(false);
                        }}
                        className={cn(
                          "min-h-[34px] flex items-center gap-1.5 border px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                          showPhotoPresets
                            ? "bg-[#0F172A] text-white border-[#0F172A]"
                            : "bg-white hover:bg-slate-100 text-slate-700 border-slate-200"
                        )}
                      >
                        <span>অবতার ({AVATAR_ITEMS.length}টি)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowPhotoPresets(true);
                          setAvatarGenderFilter('boy');
                          setShowUrlInput(false);
                        }}
                        className={cn(
                          "min-h-[34px] flex items-center border px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                          showPhotoPresets && avatarGenderFilter === 'boy'
                            ? "bg-[#0F172A] text-white border-[#0F172A]"
                            : "bg-white hover:bg-slate-100 text-slate-700 border-slate-200"
                        )}
                      >
                        <span>ছেলে</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowPhotoPresets(true);
                          setAvatarGenderFilter('girl');
                          setShowUrlInput(false);
                        }}
                        className={cn(
                          "min-h-[34px] flex items-center border px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                          showPhotoPresets && avatarGenderFilter === 'girl'
                            ? "bg-[#0F172A] text-white border-[#0F172A]"
                            : "bg-white hover:bg-slate-100 text-slate-700 border-slate-200"
                        )}
                      >
                        <span>মেয়ে</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowUrlInput(!showUrlInput);
                          setShowPhotoPresets(false);
                        }}
                        className={cn(
                          "min-h-[34px] flex items-center gap-1 border px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                          showUrlInput
                            ? "bg-[#0F172A] text-white border-[#0F172A]"
                            : "bg-white hover:bg-slate-100 text-slate-700 border-slate-200"
                        )}
                      >
                        <ImageIcon size={13} />
                        <span>লিংক</span>
                      </button>
                    </div>
                  </div>

                  {showPhotoPresets && (
                    <div className="pt-2.5 border-t border-slate-200 space-y-2.5">
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                        {[
                          { id: 'all', label: `সব (${AVATAR_ITEMS.length})` },
                          { id: 'boy', label: `ছেলে (${BOY_AVATARS.length})` },
                          { id: 'girl', label: `মেয়ে (${GIRL_AVATARS.length})` },
                        ].map(tab => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setAvatarGenderFilter(tab.id as any)}
                            className={cn(
                              "px-2.5 py-1 rounded-md text-xs font-semibold shrink-0 transition-colors border cursor-pointer",
                              avatarGenderFilter === tab.id
                                ? "bg-[#0F172A] text-white border-[#0F172A]"
                                : "bg-white hover:bg-slate-100 text-slate-600 border-slate-200"
                            )}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-5 gap-2 p-2 bg-white rounded-lg border border-slate-200 max-h-56 overflow-y-auto">
                        {AVATAR_ITEMS
                          .filter(item => avatarGenderFilter === 'all' || item.gender === avatarGenderFilter)
                          .map((item, idx) => {
                            const isSelected = formPhotoUrl === item.url;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setFormPhotoUrl(item.url)}
                                className={cn(
                                  "relative aspect-square rounded-full overflow-hidden border-2 transition-all cursor-pointer flex items-center justify-center bg-slate-50",
                                  isSelected
                                    ? "border-[#0F172A] ring-2 ring-slate-300"
                                    : "border-slate-200 hover:border-slate-400"
                                )}
                                title={item.label}
                              >
                                <img
                                  src={item.url}
                                  alt={item.label}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                                {isSelected && (
                                  <div className="absolute inset-0 bg-slate-900/35 flex items-center justify-center">
                                    <div className="w-5 h-5 bg-[#0F172A] rounded-full flex items-center justify-center">
                                      <Check size={12} className="stroke-[3] text-white" />
                                    </div>
                                  </div>
                                )}
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {showUrlInput && (
                    <div className="pt-2 border-t border-slate-200 space-y-1.5">
                      <p className="text-[11px] text-slate-600 font-semibold">অনলাইন ছবির URL দিন:</p>
                      <input
                        type="url"
                        value={formPhotoUrl}
                        onChange={(e) => setFormPhotoUrl(e.target.value)}
                        placeholder="https://example.com/photo.jpg"
                        className="w-full h-9 bg-white border border-slate-200 focus:border-[#0F172A] rounded-lg px-2.5 text-xs font-mono outline-none"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    পুরো নাম (Full Name)
                  </label>
                  <input
                    required
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full h-11 bg-slate-50 border border-slate-200 focus:border-[#0F172A] focus:bg-white rounded-xl px-3 text-sm font-medium outline-none transition-colors"
                    placeholder="যেমন: সায়মা কায়সার"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    পদবী (Category)
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as StaffCategory)}
                    className="w-full h-11 bg-slate-50 border border-slate-200 focus:border-[#0F172A] focus:bg-white rounded-xl px-3 text-xs sm:text-sm font-medium outline-none transition-colors"
                  >
                    {STAFF_CATEGORIES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    পেমেন্ট মেথড (Payment Method)
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {PAYMENT_METHODS.map(m => {
                      const isSelected = formMethod === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setFormMethod(m)}
                          className={cn(
                            "min-h-[40px] rounded-xl text-xs font-semibold border transition-colors text-center cursor-pointer",
                            isSelected
                              ? "bg-[#0F172A] text-white border-[#0F172A]"
                              : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                          )}
                        >
                          {m}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    মোবাইল নম্বর (Phone Number)
                  </label>
                  <input
                    required
                    type="tel"
                    value={formNumber}
                    onChange={(e) => setFormNumber(e.target.value)}
                    className="w-full h-11 bg-slate-50 border border-slate-200 focus:border-[#0F172A] focus:bg-white rounded-xl px-3 text-sm font-mono tabular-nums font-medium outline-none transition-colors"
                    placeholder="যেমন: 01612465402"
                  />
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 min-h-[44px] bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    className="flex-1 min-h-[44px] bg-[#0F172A] hover:bg-[#1E3A8A] text-white font-semibold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check size={15} />
                    <span>{editingStaff ? 'আপডেট করুন' : 'সেভ করুন'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 3. Delete Confirmation Modal */}
      <AnimatePresence>
        {isDeleteModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDeleteModalOpen(false)}
              className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="relative bg-white w-full max-w-xs rounded-2xl shadow-xl p-6 text-center border border-slate-200"
            >
              <div className="w-11 h-11 bg-red-50 text-red-600 rounded-xl flex items-center justify-center mx-auto mb-3 border border-red-100">
                <Trash2 size={20} />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1">মুছে ফেলতে চান?</h3>
              <p className="text-slate-600 text-xs mb-5 leading-relaxed">
                আপনি কি নিশ্চিত যে <span className="font-bold text-slate-900">{staffToDelete?.name}</span> কে তালিকা থেকে ডিলিট করবেন?
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="flex-1 min-h-[42px] bg-white border border-slate-200 text-slate-700 font-semibold rounded-xl text-xs hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  না
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex-1 min-h-[42px] bg-red-600 text-white font-semibold rounded-xl text-xs hover:bg-red-700 transition-colors cursor-pointer"
                >
                  হ্যাঁ, মুছুন
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 4. Edit Notice Modal */}
      <AnimatePresence>
        {isNoticeModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsNoticeModalOpen(false)}
              className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="relative bg-white w-full max-w-sm rounded-2xl shadow-xl p-5 border border-slate-200"
            >
              <div className="flex items-center justify-between mb-3.5">
                <h3 className="text-sm font-bold text-slate-900">জরুরি নোটিশ আপডেট</h3>
                <button
                  onClick={() => setIsNoticeModalOpen(false)}
                  className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                  aria-label="বন্ধ করুন"
                >
                  <X size={16} />
                </button>
              </div>
              <form onSubmit={handleUpdateNotice} className="space-y-3.5">
                <textarea
                  required
                  value={formNotice}
                  onChange={(e) => setFormNotice(e.target.value)}
                  placeholder="নোটিশের বক্তব্য লিখুন..."
                  rows={4}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs sm:text-sm font-medium outline-none focus:border-[#0F172A] focus:bg-white transition-colors resize-none"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsNoticeModalOpen(false)}
                    className="flex-1 min-h-[42px] bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    className="flex-1 min-h-[42px] bg-[#0F172A] hover:bg-[#1E3A8A] text-white font-semibold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check size={14} />
                    <span>আপডেট করুন</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 5. Portal PIN Configuration Modal (Admin Only) */}
      <PortalPinModal
        isOpen={isPortalPinModalOpen}
        onClose={() => setIsPortalPinModalOpen(false)}
        currentPin={portalPin}
        onSuccess={(newPin) => {
          setPortalPin(newPin);
          showToast(`নতুন ৪ ডিজিটের পোর্টাল পিন সেট হয়েছে: ${newPin}`);
        }}
      />

      {/* 6. Official Circular Logo Upload Modal (Admin Only) */}
      <AnimatePresence>
        {isLogoModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsLogoModalOpen(false)}
              className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              className="relative bg-white w-full max-w-sm rounded-2xl shadow-xl p-6 border border-slate-200 text-center"
            >
              <button
                type="button"
                onClick={() => setIsLogoModalOpen(false)}
                className="absolute top-4 right-4 min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X size={16} />
              </button>

              <h3 className="text-base font-bold text-slate-900">অফিসিয়াল লোগো ব্যবস্থাপনা</h3>
              <p className="text-xs text-slate-500 font-medium mt-1">
                আপলোড করা লোগো পোর্টাল হেডার, লক স্ক্রিন এবং PDF ও ছবিতে গোল আকারে প্রদর্শিত হবে
              </p>

              {/* Circular Logo Preview */}
              <div className="my-6 flex justify-center">
                <div className={cn(
                  "w-24 h-24 rounded-full overflow-hidden border-2 border-[#c8a24b] shadow-md flex items-center justify-center",
                  portalLogoUrl ? "bg-white" : "bg-[#0F172A] text-white"
                )}>
                  {portalLogoUrl ? (
                    <img
                      src={portalLogoUrl}
                      alt="Official Logo Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-extrabold text-2xl tracking-wider">UE</span>
                  )}
                </div>
              </div>

              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={savingLogo}
                  onClick={() => logoInputRef.current?.click()}
                  className="w-full min-h-[44px] rounded-xl bg-[#0F172A] hover:bg-[#1E3A8A] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingLogo ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                  <span>{portalLogoUrl ? 'নতুন লোগো পরিবর্তন করুন' : 'লোগো আপলোড করুন'}</span>
                </button>

                {portalLogoUrl && (
                  <button
                    type="button"
                    disabled={savingLogo}
                    onClick={handleResetLogo}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 text-slate-700 hover:text-red-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw size={14} />
                    <span>ডিফল্ট লোগোতে ফিরুন</span>
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
