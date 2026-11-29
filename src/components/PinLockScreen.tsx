import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lock, Delete, Check, ShieldCheck, KeyRound, AlertCircle } from 'lucide-react';

interface PinLockScreenProps {
  correctPin: string;
  logoUrl?: string;
  onSuccess: () => void;
  onAdminLoginClick?: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  correctPin,
  logoUrl,
  onSuccess,
  onAdminLoginClick
}) => {
  const [pin, setPin] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleVerify = (pinToTest: string) => {
    if (pinToTest.length !== 4) {
      setError('অনুগ্রহ করে ৪ ডিজিটের পিন দিন');
      return;
    }

    if (pinToTest === correctPin) {
      setIsSuccess(true);
      setError(null);
      setTimeout(() => {
        onSuccess();
      }, 300);
    } else {
      setIsShaking(true);
      setError('ভুল পিন! সঠিক ৪ ডিজিটের পিন দিন');
      setTimeout(() => {
        setIsShaking(false);
        setPin('');
      }, 600);
    }
  };

  const handleDigitPress = (digit: string) => {
    if (isSuccess) return;
    setError(null);
    if (pin.length < 4) {
      const newPin = pin + digit;
      setPin(newPin);
      if (newPin.length === 4) {
        setTimeout(() => handleVerify(newPin), 140);
      }
    }
  };

  const handleDelete = () => {
    if (isSuccess) return;
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleDone = () => {
    if (isSuccess) return;
    handleVerify(pin);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        handleDelete();
      } else if (e.key === 'Enter') {
        handleDone();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin, correctPin, isSuccess]);

  return (
    <div className="min-h-screen w-full bg-[#eef2f7] flex flex-col items-center justify-center p-4 text-slate-900 font-sans select-none">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[388px] bg-white rounded-2xl border border-slate-200/90 shadow-[0_8px_30px_rgba(15,23,42,0.06)] overflow-hidden"
      >
        {/* Executive Top Band */}
        <div className="bg-gradient-to-br from-[#0B1220] via-[#13203B] to-[#1E3A8A] px-6 py-6 text-center text-white border-b border-slate-800">
          <div className="flex justify-center mb-3.5">
            {logoUrl ? (
              <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#c8a24b] bg-white shadow-md">
                <img
                  src={logoUrl}
                  alt="Unity Earning Logo"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className={`w-14 h-14 rounded-full border-2 flex items-center justify-center transition-colors ${
                isSuccess
                  ? 'border-emerald-400 bg-emerald-600/20 text-emerald-300'
                  : 'border-[#c8a24b] bg-white/10 text-white'
              }`}>
                <Lock size={20} strokeWidth={2} />
              </div>
            )}
          </div>

          <h1 className="text-lg font-extrabold tracking-tight text-white">
            UNITY EARNING
          </h1>
          <p className="text-[11px] font-semibold tracking-widest uppercase text-[#e5c476] mt-0.5">
            E-Learning Platform
          </p>
          <p className="text-xs text-slate-300 font-medium mt-1.5">
            অফিশিয়াল স্টাফ পেমেন্ট ডিরেক্টরি · {new Date().getFullYear()}
          </p>
        </div>

        <div className="p-6 sm:p-7 flex flex-col items-center">
          {/* PIN Display Indicators */}
          <div className="w-full flex flex-col items-center mb-5">
            <motion.div
              animate={isShaking ? { x: [-6, 6, -5, 5, -2, 2, 0] } : {}}
              transition={{ duration: 0.35 }}
              className="flex items-center justify-center gap-3 py-1"
            >
              {[0, 1, 2, 3].map((index) => {
                const isFilled = pin.length > index;
                const isActiveSlot = pin.length === index && !isSuccess;
                return (
                  <div
                    key={index}
                    className={`w-12 h-13 rounded-xl border flex items-center justify-center transition-colors ${
                      isSuccess
                        ? 'border-emerald-600 bg-emerald-50'
                        : error
                        ? 'border-red-400 bg-red-50/40'
                        : isActiveSlot
                        ? 'border-[#1E3A8A] bg-white ring-2 ring-[#1E3A8A]/10'
                        : isFilled
                        ? 'border-slate-400 bg-slate-50'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <AnimatePresence>
                      {isFilled && (
                        <motion.div
                          initial={{ scale: 0, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0, opacity: 0 }}
                          transition={{ duration: 0.12 }}
                          className={`w-3 h-3 rounded-full ${
                            isSuccess ? 'bg-emerald-600' : 'bg-[#0F172A]'
                          }`}
                        />
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </motion.div>

            <div className="h-5 mt-2 text-center">
              {error ? (
                <p className="text-xs font-semibold text-red-600 flex items-center justify-center gap-1.5">
                  <AlertCircle size={13} />
                  <span>{error}</span>
                </p>
              ) : (
                <p className="text-xs font-medium text-slate-500">
                  প্রবেশ করতে ৪ ডিজিটের পিন কোড দিন
                </p>
              )}
            </div>
          </div>

          {/* Tactile Formal Keypad */}
          <div className="w-full grid grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigitPress(digit)}
                className="min-h-[52px] rounded-xl border border-slate-200 bg-slate-50/90 hover:bg-slate-100 active:bg-slate-200 font-mono tabular-nums font-bold text-lg text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
              >
                {digit}
              </button>
            ))}

            <button
              type="button"
              onClick={handleDelete}
              title="মুছে ফেলুন"
              className="min-h-[52px] rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-slate-600 font-semibold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <Delete size={17} strokeWidth={2} />
              <span>মুছুন</span>
            </button>

            <button
              type="button"
              onClick={() => handleDigitPress('0')}
              className="min-h-[52px] rounded-xl border border-slate-200 bg-slate-50/90 hover:bg-slate-100 active:bg-slate-200 font-mono tabular-nums font-bold text-lg text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
            >
              0
            </button>

            <button
              type="button"
              onClick={handleDone}
              title="কনফার্ম করুন"
              className="min-h-[52px] rounded-xl bg-[#0F172A] hover:bg-[#1E3A8A] active:bg-slate-950 text-white font-semibold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <Check size={16} strokeWidth={2.5} />
              <span>প্রবেশ</span>
            </button>
          </div>

          {/* Bottom Admin & Verification Line */}
          <div className="w-full mt-5 pt-4 border-t border-slate-200 flex flex-col items-center gap-2">
            {onAdminLoginClick && (
              <button
                type="button"
                onClick={onAdminLoginClick}
                className="min-h-[40px] px-4 rounded-lg text-xs font-semibold text-slate-700 hover:text-[#1E3A8A] hover:bg-slate-100 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <KeyRound size={14} className="text-slate-600" />
                <span>এডমিন প্যানেলে লগইন</span>
              </button>
            )}

            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium text-center">
              <ShieldCheck size={13} className="text-slate-600 shrink-0" />
              <span>Approved by Admin: Jihadul Islam</span>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
