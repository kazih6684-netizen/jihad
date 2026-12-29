import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lock, Delete, Check, ShieldCheck, AlertCircle } from 'lucide-react';

interface PinLockScreenProps {
  correctPin: string;
  logoUrl?: string;
  disableKeyboard?: boolean;
  onSuccess: () => void;
  onAdminLoginClick?: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  correctPin,
  logoUrl,
  disableKeyboard = false,
  onSuccess,
  onAdminLoginClick
}) => {
  const [pin, setPin] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleVerify = (pinToTest: string) => {
    if (pinToTest.length !== 4) {
      setError('Please enter a 4-digit PIN');
      return;
    }

    if (pinToTest === correctPin) {
      setIsSuccess(true);
      setError(null);
      setTimeout(() => {
        onSuccess();
      }, 280);
    } else {
      setIsShaking(true);
      setError('Incorrect PIN. Please enter the valid 4-digit PIN.');
      setTimeout(() => {
        setIsShaking(false);
        setPin('');
      }, 550);
    }
  };

  const handleDigitPress = (digit: string) => {
    if (isSuccess || isShaking) return;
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
    if (isSuccess || isShaking) return;
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleDone = () => {
    if (isSuccess || isShaking) return;
    handleVerify(pin);
  };

  useEffect(() => {
    if (disableKeyboard) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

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
  }, [pin, correctPin, isSuccess, isShaking, disableKeyboard]);

  return (
    <div className="min-h-screen w-full relative overflow-hidden bg-[#f3f5f8] bg-[radial-gradient(ellipse_at_top,#ffffff_0%,#f3f5f8_56%,#e5ebf3_100%)] flex flex-col items-center justify-center p-4 sm:p-6 text-[#0d1f36] font-sans select-none">
      {/* Subtle architectural hairline grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(15,41,74,0.032)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,41,74,0.032)_1px,transparent_1px)] bg-[size:36px_36px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[720px] h-[360px] bg-[radial-gradient(ellipse_at_center,rgba(166,124,55,0.09)_0%,transparent_68%)]"
      />

      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[404px] bg-white rounded-[24px] border border-[#d0dae7] shadow-[0_24px_60px_-14px_rgba(8,27,51,0.16),0_4px_12px_rgba(8,27,51,0.04)] overflow-hidden"
      >
        {/* Top Metallic Brass Hairline */}
        <div className="h-[3px] w-full bg-gradient-to-r from-[#856124] via-[#d8b97a] to-[#856124]" />

        {/* Executive Oxford Navy Header Band */}
        <div className="bg-gradient-to-br from-[#081b33] via-[#0f294a] to-[#1a3d6b] px-6 pt-7 pb-6 text-center text-white border-b-2 border-[#a67c37] relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(216,185,122,0.16)_0%,transparent_60%)]"
          />

          <div className="relative flex justify-center mb-4">
            {logoUrl ? (
              <div className="w-[74px] h-[74px] rounded-full overflow-hidden border-2 border-white/95 ring-2 ring-[#d8b97a]/75 ring-offset-2 ring-offset-[#0f294a] bg-white shadow-[0_8px_22px_rgba(0,0,0,0.32)]">
                <img
                  src={logoUrl}
                  alt="Unity Earning Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className={`w-[70px] h-[70px] rounded-full border-2 ring-2 ring-offset-2 ring-offset-[#0f294a] flex items-center justify-center transition-all duration-200 shadow-[0_8px_22px_rgba(0,0,0,0.26)] ${
                isSuccess
                  ? 'border-emerald-300 ring-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                  : 'border-[#d8b97a] ring-[#d8b97a]/35 bg-white/10 text-white'
              }`}>
                <Lock size={24} strokeWidth={2} />
              </div>
            )}
          </div>

          <h1 className="relative text-[21px] font-extrabold tracking-[0.02em] text-white leading-tight">
            UNITY EARNING
          </h1>

          <div className="relative flex items-center justify-center gap-2.5 mt-1.5">
            <span className="h-px w-6 bg-[#d8b97a]/55" />
            <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#e4c98e]">
              E-Learning Platform
            </p>
            <span className="h-px w-6 bg-[#d8b97a]/55" />
          </div>

          <p className="relative text-[12.5px] text-slate-200/90 font-medium mt-2.5">
            Official Staff Payment Directory · {new Date().getFullYear()}
          </p>
        </div>

        <div className="px-6 pt-5 pb-6 sm:px-7 flex flex-col items-center">
          {/* Recessed PIN Display Tray */}
          <div className="w-full flex flex-col items-center mb-4">
            <div className="w-full rounded-2xl bg-[#f5f7fa] border border-[#dce4ef] px-4 py-4 flex flex-col items-center shadow-[inset_0_1px_2px_rgba(15,41,74,0.04)]">
              <motion.div
                animate={isShaking ? { x: [-7, 7, -6, 6, -3, 3, 0] } : {}}
                transition={{ duration: 0.35 }}
                className="flex items-center justify-center gap-3.5"
              >
                {[0, 1, 2, 3].map((index) => {
                  const isFilled = pin.length > index;
                  const isActiveSlot = pin.length === index && !isSuccess;
                  return (
                    <div
                      key={index}
                      className={`w-[50px] h-[54px] rounded-xl border flex items-center justify-center transition-all duration-150 ${
                        isSuccess
                          ? 'border-emerald-600 bg-emerald-50 shadow-[0_0_0_3px_rgba(5,150,105,0.12)]'
                          : error
                          ? 'border-red-400 bg-red-50/60 shadow-[0_0_0_3px_rgba(220,38,38,0.10)]'
                          : isActiveSlot
                          ? 'border-[#0f294a] bg-white shadow-[0_0_0_3px_rgba(15,41,74,0.10),0_2px_6px_rgba(15,41,74,0.06)]'
                          : isFilled
                          ? 'border-[#405e82] bg-white shadow-[0_1px_3px_rgba(15,41,74,0.07)]'
                          : 'border-[#d3dce9] bg-white/85'
                      }`}
                    >
                      <AnimatePresence>
                        {isFilled && (
                          <motion.div
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            transition={{ duration: 0.12 }}
                            className={`w-3.5 h-3.5 rounded-full ${
                              isSuccess ? 'bg-emerald-600' : 'bg-[#0f294a]'
                            }`}
                          />
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </motion.div>
            </div>

            <div className="h-5 mt-3 text-center flex items-center justify-center">
              {error ? (
                <p className="text-xs font-semibold text-red-700 flex items-center justify-center gap-1.5">
                  <AlertCircle size={13} className="shrink-0" />
                  <span>{error}</span>
                </p>
              ) : isSuccess ? (
                <p className="text-xs font-semibold text-emerald-700 flex items-center justify-center gap-1.5">
                  <Check size={14} strokeWidth={2.5} className="shrink-0" />
                  <span>PIN verified successfully</span>
                </p>
              ) : (
                <p className="text-xs font-medium text-[#526277]">
                  Enter your 4-digit access PIN to continue
                </p>
              )}
            </div>
          </div>

          {/* Spacious Tactile Formal Keypad */}
          <div className="w-full grid grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigitPress(digit)}
                className="min-h-[56px] rounded-xl border border-[#d6dfeb] border-b-2 border-b-[#c2cee0] bg-[#f8fafd] hover:bg-[#edf2f8] hover:border-[#b7c6da] active:scale-[0.97] active:bg-[#e1e8f2] active:border-b font-mono tabular-nums font-bold text-[20px] text-[#0f294a] flex items-center justify-center transition-all duration-100 cursor-pointer shadow-[0_1px_2px_rgba(8,27,51,0.03)]"
              >
                {digit}
              </button>
            ))}

            <button
              type="button"
              onClick={handleDelete}
              title="Delete digit"
              className="min-h-[56px] rounded-xl border border-[#d6dfeb] border-b-2 border-b-[#c2cee0] bg-white hover:bg-red-50 hover:border-red-200 hover:border-b-red-300 hover:text-red-700 active:scale-[0.97] active:border-b text-[#526277] font-semibold text-xs flex items-center justify-center gap-1.5 transition-all duration-100 cursor-pointer"
            >
              <Delete size={17} strokeWidth={2} />
              <span>Clear</span>
            </button>

            <button
              type="button"
              onClick={() => handleDigitPress('0')}
              className="min-h-[56px] rounded-xl border border-[#d6dfeb] border-b-2 border-b-[#c2cee0] bg-[#f8fafd] hover:bg-[#edf2f8] hover:border-[#b7c6da] active:scale-[0.97] active:bg-[#e1e8f2] active:border-b font-mono tabular-nums font-bold text-[20px] text-[#0f294a] flex items-center justify-center transition-all duration-100 cursor-pointer shadow-[0_1px_2px_rgba(8,27,51,0.03)]"
            >
              0
            </button>

            <button
              type="button"
              onClick={handleDone}
              title="Confirm PIN"
              className="min-h-[56px] rounded-xl bg-gradient-to-b from-[#1a3d6b] to-[#081b33] hover:from-[#214b80] hover:to-[#0f294a] active:scale-[0.97] border border-[#081b33] border-b-2 border-b-[#040f1e] text-white font-semibold text-[13px] flex items-center justify-center gap-1.5 transition-all duration-100 cursor-pointer shadow-[0_4px_12px_rgba(15,41,74,0.26)]"
            >
              <Check size={16} strokeWidth={2.5} />
              <span>Enter</span>
            </button>
          </div>

          {/* Bottom Admin Icon & Verification Footer */}
          <div className="w-full mt-5 pt-4 border-t border-[#e3eaf3] flex items-center justify-between gap-3">
            <div className="text-[11px] text-[#526277] font-medium text-left">
              <span>Approved by Admin: <strong className="text-[#0f294a] font-bold">Jihadul Islam</strong></span>
            </div>

            {onAdminLoginClick && (
              <button
                type="button"
                onClick={onAdminLoginClick}
                title="Admin Login"
                aria-label="Admin Login"
                className="w-9 h-9 rounded-lg bg-[#0f294a] hover:bg-[#1a3d6b] active:scale-[0.95] border border-[#a67c37]/55 text-[#d8b97a] flex items-center justify-center transition-all cursor-pointer shrink-0 shadow-xs"
              >
                <ShieldCheck size={16} strokeWidth={2.2} />
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
