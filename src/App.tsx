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
  RotateCcw,
  LayoutList,
  Table2,
  Columns2,
  Languages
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
  getStaffCartoonAvatar,
  getFormalSilhouetteAvatar,
  isLegacyAutoAvatarUrl
} from './types';
import { cn } from './lib/utils';
import { PinLockScreen } from './components/PinLockScreen';
import { PortalPinModal } from './components/PortalPinModal';
import { AdminSignature } from './components/AdminSignature';
import { exportStaffDirectoryPdf, exportStaffDirectoryImage, ExportFormat } from './utils/pdfExport';
import { containsBengali, toEnglishName } from './utils/transliterateBn';

// Hardcoded Master Admin PIN
const ADMIN_PIN = '212650';
const ADMIN_STORAGE_KEY = 'unity_admin_pin_session';
const PORTAL_STORAGE_KEY = 'unity_portal_session_unlocked';
const DEFAULT_NOTICE_EN =
  'Please verify that your payment number and method are correct. Salaries will be disbursed based on this record. Contact the Admin promptly if any correction is needed.';

const FORMAL_CATEGORY_LABELS: Record<StaffCategory, { title: string; short: string }> = {
  'Senior Team Leader': { title: 'Senior Team Leader (STL)', short: 'STL' },
  'Team Leader': { title: 'Team Leader (TL)', short: 'TL' },
  'Senior Counselor': { title: 'Senior Counselor (SC)', short: 'SC' },
  'Counselor': { title: 'Counselor (CO)', short: 'CO' },
  'Teacher': { title: 'Teacher (TR)', short: 'TR' },
  'Team Trainer': { title: 'Team Trainer (TT)', short: 'TT' },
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
  const [noticeContent, setNoticeContent] = useState(DEFAULT_NOTICE_EN);
  const [rawNoticeHasBengali, setRawNoticeHasBengali] = useState(false);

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
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [formNotice, setFormNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSavingNotice, setIsSavingNotice] = useState(false);
  const [isConvertingNames, setIsConvertingNames] = useState(false);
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
      showToast('Image size must be less than 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      showToast('Failed to read the selected image');
    };
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => {
        showToast('Please select a valid image format');
      };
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
          showToast('Profile image added');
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
      showToast('Logo size must be less than 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      showToast('Failed to read the logo file');
    };
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => {
        showToast('Please select a valid image format for the logo');
      };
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
          showToast('Official logo uploaded successfully');
        } catch (error) {
          showToast('Failed to save the logo');
          console.error('Logo save error', error);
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
      showToast('Reverted to the default logo');
    } catch (error) {
      showToast('Failed to reset the logo');
      console.error('Logo reset error', error);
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

  // Real-time Notice Listener (falls back to formal English default if stored notice contains Bengali)
  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, 'settings', 'notice'), (snapshot) => {
      if (snapshot.exists()) {
        const content = String(snapshot.data().content || '');
        if (!content.trim() || containsBengali(content)) {
          setRawNoticeHasBengali(containsBengali(content));
          setNoticeContent(DEFAULT_NOTICE_EN);
        } else {
          setRawNoticeHasBengali(false);
          setNoticeContent(content);
        }
      } else {
        setRawNoticeHasBengali(false);
        setNoticeContent(DEFAULT_NOTICE_EN);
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
      showToast('Welcome! Admin mode activated');
    } else {
      setPinError(true);
      setTimeout(() => setPinError(false), 1500);
    }
  };

  const handleLogout = () => {
    setIsAdmin(false);
    localStorage.removeItem(ADMIN_STORAGE_KEY);
    showToast('Signed out of Admin mode');
  };

  const handlePortalUnlockSuccess = () => {
    setPortalUnlocked(true);
    sessionStorage.setItem(PORTAL_STORAGE_KEY, 'unlocked');
    showToast('Welcome to the Unity Earning Payment Portal');
  };

  const handlePortalLock = () => {
    setPortalUnlocked(false);
    sessionStorage.removeItem(PORTAL_STORAGE_KEY);
    showToast('Payment portal locked');
  };

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('table');

  const handleExportPdf = async () => {
    if (staff.length === 0) {
      showToast('No staff records available to download');
      return;
    }
    try {
      setIsExporting(true);
      const startMsg =
        exportFormat === 'all_in_one'
          ? 'Generating single-sheet PDF...'
          : exportFormat === 'table'
          ? 'Generating report table PDF...'
          : 'Generating official directory PDF...';
      showToast(startMsg);
      await exportStaffDirectoryPdf(staff, portalLogoUrl, exportFormat);
      showToast(
        exportFormat === 'all_in_one'
          ? 'All-in-One PDF downloaded'
          : exportFormat === 'table'
          ? 'Report Table PDF downloaded'
          : 'Official Directory PDF downloaded'
      );
    } catch (err) {
      console.error('PDF error', err);
      showToast('Failed to download PDF');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportImage = async () => {
    if (staff.length === 0) {
      showToast('No staff records available to download');
      return;
    }
    try {
      setIsExporting(true);
      const startMsg =
        exportFormat === 'all_in_one'
          ? 'Generating single-sheet HD image...'
          : exportFormat === 'table'
          ? 'Generating report table HD image...'
          : 'Generating official HD directory image...';
      showToast(startMsg);
      await exportStaffDirectoryImage(staff, portalLogoUrl, exportFormat);
      showToast(
        exportFormat === 'all_in_one'
          ? 'All-in-One HD image downloaded'
          : exportFormat === 'table'
          ? 'Report Table HD image downloaded'
          : 'Official Directory HD image downloaded'
      );
    } catch (err) {
      console.error('Image export error', err);
      showToast('Failed to download image');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(id);
    showToast(`Copied number: ${text}`);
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
    setFormName(toEnglishName(s.name));
    setFormCategory(s.category);
    setFormMethod(s.method);
    setFormNumber(s.number);
    setFormPhotoUrl(s.photoUrl && !isLegacyAutoAvatarUrl(s.photoUrl) ? s.photoUrl : '');
    setShowPhotoPresets(false);
    setShowUrlInput(false);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || isSubmitting) return;

    const cleanName = formName.trim();
    const cleanNumber = formNumber.trim();
    if (!cleanName || !cleanNumber) {
      showToast('Please enter both full name and phone number');
      return;
    }

    // Leave photoUrl empty when no custom photo/color is chosen so avatarSlotMap assigns a unique color slot
    const staffData: Record<string, any> = {
      name: cleanName,
      category: formCategory,
      method: formMethod,
      number: cleanNumber,
      photoUrl: formPhotoUrl.trim(),
    };

    try {
      setIsSubmitting(true);
      if (editingStaff) {
        await updateDoc(doc(db, 'staff', editingStaff.id), {
          ...staffData,
          updatedAt: serverTimestamp(),
        });
        showToast('Staff record updated successfully');
      } else {
        await addDoc(collection(db, 'staff'), {
          ...staffData,
          createdAt: serverTimestamp(),
          createdBy: 'admin_pin',
          order: 0,
        });
        showToast('New staff member added');
      }
      setIsModalOpen(false);
      resetForm();
    } catch (error) {
      showToast('Failed to save record. Please try again.');
      console.error('Staff save error', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClick = (s: StaffMember) => {
    setStaffToDelete(s);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!isAdmin || !staffToDelete || isDeleting) return;
    try {
      setIsDeleting(true);
      await deleteDoc(doc(db, 'staff', staffToDelete.id));
      setIsDeleteModalOpen(false);
      showToast(`${toEnglishName(staffToDelete.name)} has been removed`);
      setStaffToDelete(null);
    } catch (error) {
      showToast('Failed to delete record. Please try again.');
      console.error('Staff delete error', error);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleUpdateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || isSavingNotice) return;
    try {
      setIsSavingNotice(true);
      await setDoc(doc(db, 'settings', 'notice'), {
        content: formNotice.trim(),
        updatedAt: serverTimestamp()
      });
      setIsNoticeModalOpen(false);
      showToast('Notice updated successfully');
    } catch (error) {
      showToast('Failed to update notice');
      console.error('Notice update error', error);
    } finally {
      setIsSavingNotice(false);
    }
  };

  const bengaliNameStaff = useMemo(() => {
    return staff.filter((s) => containsBengali(s.name));
  }, [staff]);

  const handleConvertAllToEnglish = async () => {
    if (!isAdmin || isConvertingNames) return;
    if (bengaliNameStaff.length === 0 && !rawNoticeHasBengali) return;
    try {
      setIsConvertingNames(true);
      let updatedCount = 0;
      for (const s of bengaliNameStaff) {
        const engName = toEnglishName(s.name);
        if (engName && engName !== s.name) {
          await updateDoc(doc(db, 'staff', s.id), {
            name: engName,
            updatedAt: serverTimestamp(),
          });
          updatedCount++;
        }
      }
      if (rawNoticeHasBengali) {
        await setDoc(doc(db, 'settings', 'notice'), {
          content: DEFAULT_NOTICE_EN,
          updatedAt: serverTimestamp(),
        });
      }
      showToast(
        updatedCount > 0
          ? `Converted ${updatedCount} staff ${updatedCount === 1 ? 'name' : 'names'} to English permanently`
          : 'Default English notice saved'
      );
    } catch (error) {
      console.error('Convert to English error', error);
      showToast('Failed to update some records. Please try again.');
    } finally {
      setIsConvertingNames(false);
    }
  };

  const filteredStaff = useMemo(() => {
    return staff.filter(s => {
      const q = searchQuery.toLowerCase().trim();
      const engName = toEnglishName(s.name).toLowerCase();
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        engName.includes(q) ||
        s.number.includes(q);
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

  // Stable unique background color slot per staff member (uniform default profile icon with distinct colors)
  const avatarSlotMap = useMemo(() => {
    const map = new Map<string, number>();
    const stableSorted = [...staff].sort((a, b) => {
      const rankDiff = STAFF_CATEGORIES.indexOf(a.category) - STAFF_CATEGORIES.indexOf(b.category);
      if (rankDiff !== 0) return rankDiff;
      return a.id.localeCompare(b.id);
    });
    stableSorted.forEach((member, idx) => {
      map.set(member.id, idx);
    });
    return map;
  }, [staff]);

  // Distinct, formal, high-contrast brand colors so all 4 payment methods are instantly distinguishable
  const methodStyles: Record<PaymentMethod, {
    badge: string;
    numberBox: string;
  }> = {
    bKash: {
      badge: 'bg-[#c81d6a] text-white',
      numberBox: 'bg-[#f6f8fb] border-[#d8e0eb] text-[#0d1f36]',
    },
    Nagad: {
      badge: 'bg-[#d45200] text-white',
      numberBox: 'bg-[#f6f8fb] border-[#d8e0eb] text-[#0d1f36]',
    },
    Rocket: {
      badge: 'bg-[#6d28a8] text-white',
      numberBox: 'bg-[#f6f8fb] border-[#d8e0eb] text-[#0d1f36]',
    },
    Upay: {
      badge: 'bg-[#0e7490] text-white',
      numberBox: 'bg-[#f6f8fb] border-[#d8e0eb] text-[#0d1f36]',
    },
  };

  const categorySerialNum: Record<StaffCategory, string> = {
    'Senior Team Leader': '01',
    'Team Leader': '02',
    'Senior Counselor': '03',
    'Counselor': '04',
    'Teacher': '05',
    'Team Trainer': '06',
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f3f5f8] flex flex-col items-center justify-center gap-3">
        <Loader2 size={28} className="animate-spin text-[#0f294a]" />
        <p className="text-xs font-semibold text-[#526277]">Loading portal records...</p>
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
          disableKeyboard={isPinModalOpen}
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
              className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-[#081b33] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 border border-[#1a3d6b]"
            >
              <CheckCircle2 size={15} className="text-[#d8b97a] shrink-0" />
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
                className="absolute inset-0 bg-[#081b33]/55 backdrop-blur-[2px]"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.97, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 8 }}
                className={cn(
                  "relative bg-white w-full max-w-xs rounded-2xl shadow-[0_24px_56px_-12px_rgba(8,27,51,0.24)] p-6 border border-[#d8e0eb] transition-all",
                  pinError && "animate-shake border-red-400 ring-2 ring-red-100"
                )}
              >
                <div className="text-center space-y-2 mb-5">
                  <div className="w-11 h-11 rounded-xl bg-[#0f294a] text-white flex items-center justify-center mx-auto">
                    <Lock size={19} />
                  </div>
                  <h3 className="font-bold text-base text-[#0d1f36]">Admin Login</h3>
                  <p className="text-xs text-[#526277] font-medium">
                    Enter your 6-digit Admin PIN to manage the portal
                  </p>
                </div>

                <form onSubmit={handlePinSubmit} className="space-y-3.5">
                  <div className="relative">
                    <input
                      ref={pinInputRef}
                      id="admin-pin-field"
                      type={showPinText ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={10}
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value);
                        if (pinError) setPinError(false);
                      }}
                      placeholder="Admin PIN"
                      className="w-full h-11 bg-[#f6f8fb] border border-[#d8e0eb] focus:border-[#0f294a] focus:bg-white rounded-xl px-3 pr-10 text-center text-base tracking-widest font-mono tabular-nums font-bold text-[#0d1f36] placeholder:text-slate-400 outline-none transition-colors"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowPinText(!showPinText)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-[#526277] hover:text-[#0f294a] cursor-pointer"
                      aria-label="Toggle PIN visibility"
                    >
                      {showPinText ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>

                  {pinError && (
                    <div className="flex items-center justify-center gap-1.5 text-red-700 text-xs font-semibold">
                      <AlertCircle size={14} />
                      <span>Incorrect PIN. Please try again.</span>
                    </div>
                  )}

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsPinModalOpen(false)}
                      className="flex-1 min-h-[42px] bg-white border border-[#d8e0eb] hover:bg-[#f3f5f8] text-[#33465e] text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      id="submit-pin-btn"
                      type="submit"
                      className="flex-1 min-h-[42px] bg-[#0f294a] hover:bg-[#1a3d6b] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                    >
                      Sign In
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
    <div className="min-h-screen bg-[#f3f5f8] text-[#0d1f36] selection:bg-[#0f294a]/15 font-sans flex flex-col">

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-[#081b33] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 border border-[#1a3d6b]"
          >
            <CheckCircle2 size={15} className="text-[#d8b97a] shrink-0" />
            <span className="whitespace-nowrap">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Formal Sticky Top Header */}
      <header className="bg-white/95 backdrop-blur-md border-b border-[#d8e0eb] shadow-[0_1px_3px_rgba(8,27,51,0.04)] sticky top-0 z-40">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#081b33] via-[#0f294a] to-[#a67c37]" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left: Circular Logo + UNITY EARNING + E-Learning Platform */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => { if (isAdmin) setIsLogoModalOpen(true); }}
              className={cn(
                "w-10 h-10 rounded-full overflow-hidden border-[1.5px] border-[#a67c37] flex items-center justify-center shrink-0 transition-all shadow-xs",
                portalLogoUrl ? "bg-white" : "bg-[#0f294a] text-white",
                isAdmin ? "cursor-pointer hover:ring-2 hover:ring-[#a67c37]/35" : "cursor-default"
              )}
              title={isAdmin ? 'Change Official Logo' : 'Unity Earning Logo'}
            >
              {portalLogoUrl ? (
                <img
                  src={portalLogoUrl}
                  alt="Unity Earning Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-extrabold text-xs tracking-wider">UE</span>
              )}
            </button>

            <div className="min-w-0">
              <span className="block font-extrabold text-sm sm:text-base text-[#0f294a] tracking-tight leading-none whitespace-nowrap">
                UNITY EARNING
              </span>
              <span className="block text-[10px] sm:text-[11px] font-semibold text-[#a67c37] tracking-wide mt-1 leading-none whitespace-nowrap">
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
                  className="min-h-[38px] px-3 sm:px-3.5 rounded-lg bg-[#0f294a] hover:bg-[#1a3d6b] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
                  title="Add new staff member"
                >
                  <Plus size={15} />
                  <span>Add Staff</span>
                </button>

                <button
                  id="logout-btn"
                  onClick={handleLogout}
                  className="min-h-[38px] min-w-[38px] px-2.5 rounded-lg border border-[#d8e0eb] bg-white hover:bg-red-50 hover:border-red-200 text-[#526277] hover:text-red-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  title="Admin Logout"
                  aria-label="Admin Logout"
                >
                  <LogOut size={15} />
                  <span className="hidden sm:inline">Logout</span>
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
                title="Admin Login"
                aria-label="Admin Login"
                className="min-h-[38px] min-w-[38px] rounded-lg bg-[#0f294a] hover:bg-[#1a3d6b] active:scale-[0.96] border border-[#a67c37]/55 text-[#d8b97a] flex items-center justify-center transition-all cursor-pointer shrink-0 shadow-xs"
              >
                <ShieldCheck size={17} strokeWidth={2.2} />
              </button>
            )}

            <button
              id="lock-portal-header-btn"
              onClick={handlePortalLock}
              className="min-h-[38px] min-w-[38px] rounded-lg border border-[#d8e0eb] bg-white hover:bg-[#f3f5f8] text-[#526277] hover:text-[#0f294a] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="Lock Portal"
              aria-label="Lock Portal"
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
          <section className="bg-white rounded-2xl border border-[#d8e0eb] shadow-[0_2px_10px_rgba(8,27,51,0.03)] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={16} className="text-[#a67c37] shrink-0" />
                  <h2 className="text-sm font-bold text-[#0f294a]">
                    Admin Controls &amp; Official Document Export
                  </h2>
                </div>
                <p className="text-xs text-[#526277] font-medium">
                  Manage official logo, access PIN, and export HD images or PDF reports in three layouts
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(bengaliNameStaff.length > 0 || rawNoticeHasBengali) && (
                  <button
                    id="convert-names-english-btn"
                    type="button"
                    disabled={isConvertingNames}
                    onClick={handleConvertAllToEnglish}
                    className="min-h-[38px] px-3 rounded-lg border border-[#d8b97a] bg-[#f9f5eb] hover:bg-[#f1e7cf] text-[#5c4215] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                    title="Permanently save converted English names to the database"
                  >
                    {isConvertingNames ? (
                      <Loader2 size={14} className="animate-spin text-[#a67c37]" />
                    ) : (
                      <Languages size={14} className="text-[#a67c37]" />
                    )}
                    <span>
                      {isConvertingNames
                        ? 'Converting...'
                        : `Convert Names to English${bengaliNameStaff.length > 0 ? ` (${bengaliNameStaff.length})` : ''}`}
                    </span>
                  </button>
                )}

                <button
                  id="upload-logo-btn"
                  onClick={() => setIsLogoModalOpen(true)}
                  className="min-h-[38px] px-3 rounded-lg border border-[#d8e0eb] bg-[#f6f8fb] hover:bg-[#edf2f8] text-[#0f294a] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  title="Upload or change the circular official logo"
                >
                  <Upload size={14} className="text-[#a67c37]" />
                  <span>Upload Logo</span>
                </button>

                <button
                  id="portal-pin-settings-btn"
                  onClick={() => setIsPortalPinModalOpen(true)}
                  className="min-h-[38px] px-3 rounded-lg border border-[#d8e0eb] bg-[#f6f8fb] hover:bg-[#edf2f8] text-[#0f294a] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  title="Update the 4-digit portal access PIN"
                >
                  <KeyRound size={14} className="text-[#526277]" />
                  <span>PIN:</span>
                  <span className="font-mono tabular-nums font-bold text-[#0f294a]">{portalPin}</span>
                </button>
              </div>
            </div>

            {/* Download Format Switcher + Action Buttons */}
            <div className="pt-3.5 border-t border-[#e5ebf3] flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="inline-flex items-center p-1 rounded-xl bg-[#f1f4f8] border border-[#dce3ee] max-w-full overflow-x-auto no-scrollbar self-start">
                <button
                  id="format-table-btn"
                  type="button"
                  onClick={() => setExportFormat('table')}
                  className={cn(
                    "min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0",
                    exportFormat === 'table'
                      ? "bg-[#0f294a] text-white shadow-xs"
                      : "text-[#526277] hover:text-[#0f294a]"
                  )}
                >
                  <Table2 size={14} />
                  <span>Report Table</span>
                </button>
                <button
                  id="format-all-in-one-btn"
                  type="button"
                  onClick={() => setExportFormat('all_in_one')}
                  className={cn(
                    "min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0",
                    exportFormat === 'all_in_one'
                      ? "bg-[#0f294a] text-white shadow-xs"
                      : "text-[#526277] hover:text-[#0f294a]"
                  )}
                  title="All staff records side-by-side in two columns on one sheet"
                >
                  <Columns2 size={14} />
                  <span>All-in-One</span>
                </button>
                <button
                  id="format-directory-btn"
                  type="button"
                  onClick={() => setExportFormat('directory')}
                  className={cn(
                    "min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0",
                    exportFormat === 'directory'
                      ? "bg-[#0f294a] text-white shadow-xs"
                      : "text-[#526277] hover:text-[#0f294a]"
                  )}
                >
                  <LayoutList size={14} />
                  <span>Directory</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  id="download-phone-frame-image-btn"
                  onClick={handleExportImage}
                  disabled={isExporting}
                  className="flex-1 sm:flex-initial min-h-[42px] px-4 rounded-xl border border-[#b8c6db] bg-white hover:bg-[#f6f8fb] text-[#0f294a] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  title="Download official HD PNG image"
                >
                  {isExporting ? <Loader2 size={15} className="animate-spin" /> : <ImageIcon size={15} className="text-[#0f294a]" />}
                  <span>Download Image</span>
                </button>

                <button
                  id="download-phone-frame-pdf-btn"
                  onClick={handleExportPdf}
                  disabled={isExporting}
                  className="flex-1 sm:flex-initial min-h-[42px] px-4 rounded-xl bg-[#0f294a] hover:bg-[#1a3d6b] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-xs"
                  title="Download official PDF document"
                >
                  {isExporting ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />}
                  <span>Download PDF</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Formal Warm Champagne/Brass Notice Banner */}
        <AnimatePresence>
          {showNotice && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="bg-[#f9f5eb] border border-[#e3d4b4] rounded-2xl p-4 relative"
            >
              <div className="flex items-start gap-3 pr-8">
                <div className="w-8 h-8 rounded-lg bg-[#efe5ce] text-[#7a581d] flex items-center justify-center shrink-0 mt-0.5">
                  <Info size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 mb-1">
                    <span className="text-[#5c4215] font-bold text-xs">
                      Important Notice
                    </span>
                    {isAdmin && (
                      <button
                        id="edit-notice-btn"
                        onClick={() => { setFormNotice(noticeContent); setIsNoticeModalOpen(true); }}
                        className="text-[#6b4d18] hover:text-[#3f2c0c] bg-[#efe5ce] hover:bg-[#e5d6b5] text-[11px] font-semibold px-2 py-0.5 rounded-md transition-colors flex items-center gap-1 cursor-pointer"
                        title="Edit Notice"
                      >
                        <Edit3 size={11} />
                        <span>Edit</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[#3f2e12] text-xs sm:text-[13px] leading-relaxed font-medium">
                    {noticeContent}
                  </p>
                </div>
                <button
                  onClick={() => setShowNotice(false)}
                  className="absolute top-3 right-3 min-w-[32px] min-h-[32px] flex items-center justify-center text-[#7a581d] hover:text-[#3f2e12] hover:bg-[#efe5ce] rounded-lg transition-colors cursor-pointer"
                  title="Dismiss"
                  aria-label="Dismiss Notice"
                >
                  <X size={15} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Search & Category Filter Card */}
        <section className="bg-white rounded-2xl border border-[#d8e0eb] shadow-[0_2px_10px_rgba(8,27,51,0.03)] p-3.5 sm:p-4 space-y-3">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#73849b] pointer-events-none" />
            <input
              id="staff-search-input"
              type="text"
              placeholder="Search by staff name or phone number..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 bg-[#f6f8fb] border border-[#d8e0eb] hover:border-[#b8c6db] focus:border-[#0f294a] focus:bg-white rounded-xl pl-10 pr-10 text-xs sm:text-sm font-medium text-[#0d1f36] placeholder:text-[#73849b] outline-none transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-[#73849b] hover:text-[#0f294a] rounded-md cursor-pointer"
                aria-label="Clear search"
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
                  ? "bg-[#0f294a] text-white border-[#0f294a] shadow-xs"
                  : "bg-[#f6f8fb] text-[#33465e] border-[#d8e0eb] hover:bg-[#edf2f8] hover:border-[#b8c6db]"
              )}
            >
              <span>All Designations</span>
              <span className={cn(
                "font-mono tabular-nums text-[11px]",
                selectedCategory === 'All' ? "text-[#d8b97a]" : "text-[#73849b]"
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
                      ? "bg-[#0f294a] text-white border-[#0f294a] shadow-xs"
                      : "bg-[#f6f8fb] text-[#33465e] border-[#d8e0eb] hover:bg-[#edf2f8] hover:border-[#b8c6db]"
                  )}
                >
                  <span>{cat}</span>
                  <span className={cn(
                    "font-mono tabular-nums text-[11px]",
                    isSelected ? "text-[#d8b97a]" : "text-[#73849b]"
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
          <div className="bg-white rounded-2xl border border-[#d8e0eb] p-10 text-center space-y-2.5">
            <div className="w-11 h-11 bg-[#f3f5f8] text-[#526277] rounded-xl flex items-center justify-center mx-auto">
              <Search size={20} />
            </div>
            <h3 className="font-bold text-sm text-[#0d1f36]">No records found</h3>
            <p className="text-xs text-[#526277] max-w-xs mx-auto">
              {searchQuery
                ? `No staff name or phone number matched "${searchQuery}".`
                : 'No staff members have been added to this designation yet.'}
            </p>
            <button
              onClick={() => { setSearchQuery(''); setSelectedCategory('All'); }}
              className="mt-1 inline-flex items-center justify-center min-h-[40px] px-4 rounded-xl border border-[#d8e0eb] bg-[#f6f8fb] hover:bg-[#edf2f8] text-xs font-semibold text-[#0f294a] cursor-pointer transition-colors"
            >
              Reset Filters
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
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#d4dce8]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono tabular-nums text-xs font-bold text-white bg-[#0f294a] px-2.5 py-1 rounded-md shrink-0">
                        {categorySerialNum[category]}
                      </span>
                      <h2 className="font-bold text-sm sm:text-base text-[#0f294a] tracking-tight truncate">
                        {FORMAL_CATEGORY_LABELS[category]?.title || category}
                      </h2>
                    </div>
                    <span className="text-xs font-semibold text-[#526277] tabular-nums-strict whitespace-nowrap shrink-0">
                      {members.length} {members.length === 1 ? 'Member' : 'Members'}
                    </span>
                  </div>

                  {/* Staff Cards Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <AnimatePresence mode="popLayout">
                      {members.map((s) => {
                        const mStyle = methodStyles[s.method] || methodStyles.bKash;
                        const isCopied = copiedId === s.id;
                        const displayName = toEnglishName(s.name);

                        return (
                          <motion.div
                            key={s.id}
                            layout
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.98 }}
                            transition={{ duration: 0.14 }}
                            className="bg-white rounded-2xl p-3.5 sm:p-4 border border-[#d8e0eb] shadow-[0_1px_4px_rgba(8,27,51,0.03)] hover:shadow-[0_8px_20px_rgba(8,27,51,0.07)] hover:border-[#b8c6db] transition-all flex items-center justify-between gap-3"
                          >
                            {/* Left: Uniform Profile Icon with Unique Color + Name + Neutral Number */}
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <img
                                src={getStaffCartoonAvatar({ ...s, name: displayName }, avatarSlotMap.get(s.id))}
                                alt={displayName}
                                referrerPolicy="no-referrer"
                                className="w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full object-cover border-2 border-white ring-1 ring-[#d8e0eb] shadow-xs shrink-0"
                                onError={(e) => {
                                  e.currentTarget.src = getFormalSilhouetteAvatar(displayName, s.id, avatarSlotMap.get(s.id));
                                }}
                              />

                              <div className="min-w-0 flex-1">
                                <h3 className="font-bold text-sm sm:text-[15px] text-[#0d1f36] truncate leading-snug">
                                  {displayName}
                                </h3>

                                <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                                  <div className={cn(
                                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono tabular-nums text-xs sm:text-[13px] font-bold tracking-wide max-w-full",
                                    mStyle.numberBox
                                  )}>
                                    <Phone size={12} className="text-[#526277] shrink-0" />
                                    <span className="truncate">{s.number}</span>
                                  </div>

                                  {isAdmin && (
                                    <div className="inline-flex items-center gap-0.5">
                                      <button
                                        onClick={() => handleEdit(s)}
                                        className="min-w-[34px] min-h-[34px] flex items-center justify-center text-[#73849b] hover:text-[#0f294a] hover:bg-[#edf2f8] rounded-md transition-colors cursor-pointer"
                                        title="Edit Record"
                                        aria-label="Edit Record"
                                      >
                                        <Edit3 size={14} />
                                      </button>
                                      <button
                                        onClick={() => handleDeleteClick(s)}
                                        className="min-w-[34px] min-h-[34px] flex items-center justify-center text-[#73849b] hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                        title="Delete Record"
                                        aria-label="Delete Record"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Right Column: Dignified Payment Method Label above Copy Button */}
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
                                    : "bg-[#f6f8fb] hover:bg-[#0f294a] text-[#0f294a] hover:text-white border-[#d8e0eb] hover:border-[#0f294a]"
                                )}
                                title="Copy Phone Number"
                              >
                                {isCopied ? <Check size={13} strokeWidth={2.5} /> : <Copy size={13} />}
                                <span>{isCopied ? 'Copied' : 'Copy'}</span>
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
      <footer className="mt-10 border-t border-[#d8e0eb] bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-7 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className={cn(
              "w-10 h-10 rounded-full overflow-hidden border-[1.5px] border-[#a67c37] flex items-center justify-center shrink-0",
              portalLogoUrl ? "bg-white" : "bg-[#0f294a] text-white"
            )}>
              {portalLogoUrl ? (
                <img
                  src={portalLogoUrl}
                  alt="Unity Earning Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-extrabold text-xs tracking-wider">UE</span>
              )}
            </div>
            <div>
              <p className="text-sm font-extrabold text-[#0f294a] tracking-tight leading-none">UNITY EARNING</p>
              <p className="text-[11px] font-semibold text-[#526277] mt-1">
                E-Learning Platform · © {new Date().getFullYear()} All rights reserved.
              </p>
            </div>
          </div>

          {/* Admin Identification First ("Jihadul Islam"), Then Authentic Flowing Signature */}
          <div className="w-full sm:w-auto sm:text-right border-t sm:border-t-0 pt-4 sm:pt-0 border-[#e5ebf3] flex flex-col sm:items-end">
            <p className="text-[10px] font-bold tracking-wider uppercase text-[#526277]">
              Approved by Admin
            </p>
            <p className="text-sm font-extrabold text-[#0f294a] mt-0.5">
              Jihadul Islam
            </p>
            <AdminSignature className="w-44 h-11 mt-1" />
            <div className="w-44 border-t border-[#94a3b8] mt-0.5 pt-1 sm:text-right">
              <p className="text-[10px] font-semibold text-[#526277]">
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
              className="absolute inset-0 bg-[#081b33]/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              className={cn(
                "relative bg-white w-full max-w-xs rounded-2xl shadow-[0_24px_56px_-12px_rgba(8,27,51,0.24)] p-6 border border-[#d8e0eb] transition-all",
                pinError && "animate-shake border-red-400 ring-2 ring-red-100"
              )}
            >
              <div className="text-center space-y-2 mb-5">
                <div className="w-11 h-11 bg-[#0f294a] text-white rounded-xl flex items-center justify-center mx-auto">
                  <Lock size={19} />
                </div>
                <h3 className="font-bold text-base text-[#0d1f36]">Enter Admin PIN</h3>
                <p className="text-xs text-[#526277] font-medium">
                  Enter your 6-digit PIN code to access the management panel
                </p>
              </div>

              <form onSubmit={handlePinSubmit} className="space-y-3.5">
                <div className="relative">
                  <input
                    ref={pinInputRef}
                    id="admin-pin-field"
                    type={showPinText ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={10}
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      if (pinError) setPinError(false);
                    }}
                    placeholder="PIN Code"
                    className="w-full h-11 bg-[#f6f8fb] border border-[#d8e0eb] focus:border-[#0f294a] focus:bg-white rounded-xl px-3 pr-10 text-center text-base tracking-widest font-mono tabular-nums font-bold text-[#0d1f36] placeholder:text-slate-400 outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPinText(!showPinText)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-[#526277] hover:text-[#0f294a] cursor-pointer"
                    aria-label="Toggle PIN visibility"
                  >
                    {showPinText ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {pinError && (
                  <div className="flex items-center justify-center gap-1.5 text-red-700 text-xs font-semibold">
                    <AlertCircle size={14} />
                    <span>Incorrect PIN code. Please try again.</span>
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsPinModalOpen(false)}
                    className="flex-1 min-h-[42px] bg-white border border-[#d8e0eb] hover:bg-[#f3f5f8] text-[#33465e] text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    id="submit-pin-btn"
                    type="submit"
                    className="flex-1 min-h-[42px] bg-[#0f294a] hover:bg-[#1a3d6b] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    Sign In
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
              onClick={() => { if (!isSubmitting) setIsModalOpen(false); }}
              className="absolute inset-0 bg-[#081b33]/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 10 }}
              className="relative bg-white w-full max-w-md max-h-[90vh] flex flex-col rounded-2xl shadow-[0_24px_56px_-12px_rgba(8,27,51,0.24)] overflow-hidden border border-[#d8e0eb]"
            >
              <div className="px-5 py-3.5 border-b border-[#d8e0eb] flex items-center justify-between bg-[#f6f8fb] shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 bg-[#0f294a] text-white rounded-lg flex items-center justify-center">
                    {editingStaff ? <Edit3 size={15} /> : <Plus size={15} />}
                  </div>
                  <h3 className="text-sm font-bold text-[#0d1f36]">
                    {editingStaff ? 'Edit Staff Member' : 'Add New Staff Member'}
                  </h3>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center text-[#526277] hover:text-[#0f294a] hover:bg-[#e5ebf3] rounded-lg cursor-pointer transition-colors"
                  aria-label="Close"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
                {/* Profile Picture Selector Section */}
                <div className="bg-[#f6f8fb] border border-[#d8e0eb] rounded-xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-[#33465e]">
                      Profile Icon / Photo
                    </label>
                    {formPhotoUrl && (
                      <button
                        type="button"
                        onClick={() => setFormPhotoUrl('')}
                        className="text-xs text-red-700 hover:text-red-800 font-semibold hover:underline cursor-pointer"
                      >
                        Remove Photo
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex flex-col items-center shrink-0">
                      {formPhotoUrl ? (
                        <div className="relative">
                          <img
                            src={formPhotoUrl}
                            alt="Preview"
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-full object-cover border border-[#cbd5e1]"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => setFormPhotoUrl('')}
                            className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full p-0.5 shadow-xs hover:bg-red-700 cursor-pointer"
                            title="Remove"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : formName.trim() ? (
                        <img
                          src={getStaffCartoonAvatar(
                            { id: editingStaff?.id, name: formName.trim() },
                            editingStaff ? avatarSlotMap.get(editingStaff.id) : undefined
                          )}
                          alt="Auto Assigned"
                          className="w-14 h-14 rounded-full object-cover border border-[#cbd5e1]"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-full bg-white border border-dashed border-[#b8c6db] flex flex-col items-center justify-center text-[#73849b]">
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
                        className="min-h-[34px] flex items-center gap-1.5 bg-white hover:bg-[#edf2f8] text-[#0f294a] border border-[#d8e0eb] px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Upload size={13} className="text-[#a67c37]" />
                        <span>Upload</span>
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
                            ? "bg-[#0f294a] text-white border-[#0f294a]"
                            : "bg-white hover:bg-[#edf2f8] text-[#0f294a] border-[#d8e0eb]"
                        )}
                      >
                        <span>Colors ({AVATAR_ITEMS.length})</span>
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
                            ? "bg-[#0f294a] text-white border-[#0f294a]"
                            : "bg-white hover:bg-[#edf2f8] text-[#0f294a] border-[#d8e0eb]"
                        )}
                      >
                        <ImageIcon size={13} />
                        <span>Image URL</span>
                      </button>
                    </div>
                  </div>

                  {showPhotoPresets && (
                    <div className="pt-2.5 border-t border-[#d8e0eb] space-y-2">
                      <p className="text-[11px] font-semibold text-[#526277]">
                        Choose a default profile background color:
                      </p>

                      <div className="grid grid-cols-5 gap-2 p-2 bg-white rounded-lg border border-[#d8e0eb] max-h-56 overflow-y-auto">
                        {AVATAR_ITEMS.map((item, idx) => {
                            const isSelected = formPhotoUrl === item.url;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setFormPhotoUrl(item.url)}
                                className={cn(
                                  "relative aspect-square rounded-full overflow-hidden border-2 transition-all cursor-pointer flex items-center justify-center bg-[#f6f8fb]",
                                  isSelected
                                    ? "border-[#0f294a] ring-2 ring-[#a67c37]/50"
                                    : "border-[#d8e0eb] hover:border-[#73849b]"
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
                                  <div className="absolute inset-0 bg-[#081b33]/35 flex items-center justify-center">
                                    <div className="w-5 h-5 bg-[#0f294a] rounded-full flex items-center justify-center">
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
                    <div className="pt-2 border-t border-[#d8e0eb] space-y-1.5">
                      <p className="text-[11px] text-[#526277] font-semibold">Enter image URL:</p>
                      <input
                        type="url"
                        value={formPhotoUrl}
                        onChange={(e) => setFormPhotoUrl(e.target.value)}
                        placeholder="https://example.com/photo.jpg"
                        className="w-full h-9 bg-white border border-[#d8e0eb] focus:border-[#0f294a] rounded-lg px-2.5 text-xs font-mono text-[#0d1f36] placeholder:text-slate-400 outline-none"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#33465e] mb-1.5">
                    Full Name
                  </label>
                  <input
                    required
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full h-11 bg-[#f6f8fb] border border-[#d8e0eb] focus:border-[#0f294a] focus:bg-white rounded-xl px-3 text-sm font-medium text-[#0d1f36] placeholder:text-slate-400 outline-none transition-colors"
                    placeholder="e.g. Saima Kaysar"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#33465e] mb-1.5">
                    Designation
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as StaffCategory)}
                    className="w-full h-11 bg-[#f6f8fb] border border-[#d8e0eb] focus:border-[#0f294a] focus:bg-white rounded-xl px-3 text-xs sm:text-sm font-medium text-[#0d1f36] outline-none transition-colors"
                  >
                    {STAFF_CATEGORIES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#33465e] mb-1.5">
                    Payment Method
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
                              ? "bg-[#0f294a] text-white border-[#0f294a]"
                              : "bg-[#f6f8fb] hover:bg-[#edf2f8] text-[#33465e] border-[#d8e0eb]"
                          )}
                        >
                          {m}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#33465e] mb-1.5">
                    Payment Phone Number
                  </label>
                  <input
                    required
                    type="tel"
                    value={formNumber}
                    onChange={(e) => setFormNumber(e.target.value)}
                    className="w-full h-11 bg-[#f6f8fb] border border-[#d8e0eb] focus:border-[#0f294a] focus:bg-white rounded-xl px-3 text-sm font-mono tabular-nums font-medium text-[#0d1f36] placeholder:text-slate-400 outline-none transition-colors"
                    placeholder="e.g. 01612465402"
                  />
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 min-h-[44px] bg-white border border-[#d8e0eb] hover:bg-[#f3f5f8] text-[#33465e] font-semibold rounded-xl text-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 min-h-[44px] bg-[#0f294a] hover:bg-[#1a3d6b] text-white font-semibold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                    <span>{isSubmitting ? 'Saving...' : editingStaff ? 'Update Record' : 'Save Record'}</span>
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
              onClick={() => { if (!isDeleting) setIsDeleteModalOpen(false); }}
              className="absolute inset-0 bg-[#081b33]/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="relative bg-white w-full max-w-xs rounded-2xl shadow-[0_24px_56px_-12px_rgba(8,27,51,0.24)] p-6 text-center border border-[#d8e0eb]"
            >
              <div className="w-11 h-11 bg-red-50 text-red-700 rounded-xl flex items-center justify-center mx-auto mb-3 border border-red-100">
                <Trash2 size={20} />
              </div>
              <h3 className="text-base font-bold text-[#0d1f36] mb-1">Remove Staff Member?</h3>
              <p className="text-[#526277] text-xs mb-5 leading-relaxed">
                Are you sure you want to permanently delete <span className="font-bold text-[#0d1f36]">{staffToDelete ? toEnglishName(staffToDelete.name) : ''}</span> from the directory?
              </p>
              <div className="flex gap-2">
                <button
                  disabled={isDeleting}
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="flex-1 min-h-[42px] bg-white border border-[#d8e0eb] text-[#33465e] font-semibold rounded-xl text-xs hover:bg-[#f3f5f8] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  disabled={isDeleting}
                  onClick={confirmDelete}
                  className="flex-1 min-h-[42px] bg-red-700 text-white font-semibold rounded-xl text-xs hover:bg-red-800 transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isDeleting && <Loader2 size={14} className="animate-spin" />}
                  <span>{isDeleting ? 'Deleting...' : 'Yes, Delete'}</span>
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
              onClick={() => { if (!isSavingNotice) setIsNoticeModalOpen(false); }}
              className="absolute inset-0 bg-[#081b33]/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="relative bg-white w-full max-w-sm rounded-2xl shadow-[0_24px_56px_-12px_rgba(8,27,51,0.24)] p-5 border border-[#d8e0eb]"
            >
              <div className="flex items-center justify-between mb-3.5">
                <h3 className="text-sm font-bold text-[#0d1f36]">Update Important Notice</h3>
                <button
                  onClick={() => setIsNoticeModalOpen(false)}
                  disabled={isSavingNotice}
                  className="min-w-[32px] min-h-[32px] flex items-center justify-center text-[#526277] hover:text-[#0f294a] hover:bg-[#edf2f8] rounded-lg cursor-pointer"
                  aria-label="Close"
                >
                  <X size={16} />
                </button>
              </div>
              <form onSubmit={handleUpdateNotice} className="space-y-3.5">
                <textarea
                  required
                  value={formNotice}
                  onChange={(e) => setFormNotice(e.target.value)}
                  placeholder="Write the announcement message..."
                  rows={4}
                  className="w-full bg-[#f6f8fb] border border-[#d8e0eb] rounded-xl p-3 text-xs sm:text-sm font-medium text-[#0d1f36] placeholder:text-slate-400 outline-none focus:border-[#0f294a] focus:bg-white transition-colors resize-none"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={isSavingNotice}
                    onClick={() => setIsNoticeModalOpen(false)}
                    className="flex-1 min-h-[42px] bg-white border border-[#d8e0eb] hover:bg-[#f3f5f8] text-[#33465e] font-semibold rounded-xl text-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingNotice}
                    className="flex-1 min-h-[42px] bg-[#0f294a] hover:bg-[#1a3d6b] text-white font-semibold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isSavingNotice ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                    <span>{isSavingNotice ? 'Updating...' : 'Save Notice'}</span>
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
          showToast(`New 4-digit portal PIN set: ${newPin}`);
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
              className="absolute inset-0 bg-[#081b33]/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              className="relative bg-white w-full max-w-sm rounded-2xl shadow-[0_24px_56px_-12px_rgba(8,27,51,0.24)] p-6 border border-[#d8e0eb] text-center"
            >
              <button
                type="button"
                onClick={() => setIsLogoModalOpen(false)}
                className="absolute top-4 right-4 min-w-[34px] min-h-[34px] rounded-lg border border-[#d8e0eb] bg-white hover:bg-[#f3f5f8] text-[#526277] hover:text-[#0f294a] flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X size={16} />
              </button>

              <h3 className="text-base font-bold text-[#0d1f36]">Official Logo Management</h3>
              <p className="text-xs text-[#526277] font-medium mt-1">
                The uploaded logo appears in circular format across the header, lock screen, PDF reports, and exported images.
              </p>

              {/* Circular Logo Preview */}
              <div className="my-6 flex justify-center">
                <div className={cn(
                  "w-24 h-24 rounded-full overflow-hidden border-2 border-[#a67c37] ring-2 ring-[#d8b97a]/40 ring-offset-2 shadow-md flex items-center justify-center",
                  portalLogoUrl ? "bg-white" : "bg-[#0f294a] text-white"
                )}>
                  {portalLogoUrl ? (
                    <img
                      src={portalLogoUrl}
                      alt="Official Logo Preview"
                      referrerPolicy="no-referrer"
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
                  className="w-full min-h-[44px] rounded-xl bg-[#0f294a] hover:bg-[#1a3d6b] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingLogo ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                  <span>{portalLogoUrl ? 'Change Official Logo' : 'Upload Official Logo'}</span>
                </button>

                {portalLogoUrl && (
                  <button
                    type="button"
                    disabled={savingLogo}
                    onClick={handleResetLogo}
                    className="w-full min-h-[42px] rounded-xl border border-[#d8e0eb] bg-white hover:bg-red-50 hover:border-red-200 text-[#33465e] hover:text-red-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw size={14} />
                    <span>Revert to Default Logo</span>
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
