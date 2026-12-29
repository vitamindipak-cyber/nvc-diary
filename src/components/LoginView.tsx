import type { User } from 'firebase/auth';
import { signInWithPopup, signOut } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { auth, googleProvider } from '../lib/firebase';
import { ORG, ROLE_LABELS, type RoleCode } from '../lib/org';
import type { UserProfileDoc } from '../lib/diaryService';

interface LoginViewProps {
  authUser: User | null;
  profile: UserProfileDoc | null;
  submitting: boolean;
  onEnter: (
    user: User,
    role: RoleCode,
    divisionIndex: number,
    branchIndex: number,
    officerName: string
  ) => Promise<void>;
}

export function LoginView({ authUser, profile, submitting, onEnter }: LoginViewProps) {
  const [role, setRole] = useState<RoleCode>(profile?.lastRole || 'o');
  const [divisionIndex, setDivisionIndex] = useState<number>(
    profile && profile.lastDivision >= 0 && profile.lastDivision < ORG.length
      ? profile.lastDivision
      : 0
  );
  const [branchIndex, setBranchIndex] = useState<number>(() => {
    const div =
      profile && profile.lastDivision >= 0 && profile.lastDivision < ORG.length
        ? profile.lastDivision
        : 0;
    const maxB = ORG[div].branches.length - 1;
    if (profile && profile.lastBranch >= 0 && profile.lastBranch <= maxB) {
      return profile.lastBranch;
    }
    return 0;
  });
  const [officerName, setOfficerName] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [authBusy, setAuthBusy] = useState<boolean>(false);

  useEffect(() => {
    if (!profile) return;
    setRole(profile.lastRole || 'o');
    const div =
      profile.lastDivision >= 0 && profile.lastDivision < ORG.length ? profile.lastDivision : 0;
    setDivisionIndex(div);
    const maxB = ORG[div].branches.length - 1;
    setBranchIndex(
      profile.lastBranch >= 0 && profile.lastBranch <= maxB ? profile.lastBranch : 0
    );
    if (profile.lastRole === 'o' && profile.lastActorName) {
      const match = profile.lastActorName.match(/^(.*?)\s*\(अधिकृत\)/);
      if (match && match[1]) setOfficerName(match[1].trim());
    }
  }, [profile]);

  const handleDivisionChange = (nextDiv: number) => {
    setDivisionIndex(nextDiv);
    setBranchIndex(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedName = officerName.trim().replace(/\s+/g, ' ');
    if (role === 'o' && !trimmedName) {
      setErrorMsg('कृपया आफ्नो नाम लेख्नुहोस्।');
      return;
    }

    let activeUser = authUser;
    if (!activeUser) {
      setAuthBusy(true);
      try {
        // Trigger popup synchronously inside user gesture handler
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('popup-closed-by-user')) {
          setErrorMsg('लगइन प्रक्रिया रद्द गरियो।');
        } else if (msg.includes('popup-blocked')) {
          setErrorMsg('ब्राउजरले पपअप रोक्यो। कृपया पपअप अनुमति दिनुहोस्।');
        } else {
          setErrorMsg('Google प्रमाणीकरण सफल भएन। पुनः प्रयास गर्नुहोस्।');
        }
        setAuthBusy(false);
        return;
      }
      setAuthBusy(false);
    }

    try {
      await onEnter(activeUser, role, divisionIndex, branchIndex, trimmedName);
    } catch {
      setErrorMsg('डाटा सेभ गर्न समस्या आयो। कृपया पुनः प्रयास गर्नुहोस्।');
    }
  };

  const busy = authBusy || submitting;
  const showDivision = role === 'o' || role === 'b' || role === 'd';
  const showBranch = role === 'o' || role === 'b';
  const showOfficerName = role === 'o';
  const branches = ORG[divisionIndex]?.branches ?? [];

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-3xl bg-white/90 backdrop-blur-md border border-slate-200/80 shadow-[0_16px_44px_rgba(15,23,42,0.14)] p-6 sm:p-8">
        <div className="text-center mb-6">
          <img
            src="/assets/aistudio/logo_d9617d3a.jpeg"
            alt="राष्ट्रिय सतर्कता केन्द्र लोगो"
            referrerPolicy="no-referrer"
            className="mx-auto max-h-24 w-auto rounded-xl object-contain shadow-sm mb-4"
          />
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            राष्ट्रिय सतर्कता केन्द्र
          </h1>
          <p className="text-sm text-slate-600 mt-1">NVC Diary · दैनिक कार्य प्रणाली</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-role" className="block text-sm font-medium text-slate-800 mb-1.5">
              पद
            </label>
            <select
              id="login-role"
              value={role}
              onChange={(e) => {
                setRole(e.target.value as RoleCode);
                setErrorMsg('');
              }}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#f8fafc] text-slate-900 text-base focus:border-[#2554c7]"
            >
              {(Object.keys(ROLE_LABELS) as RoleCode[]).map((code) => (
                <option key={code} value={code}>
                  {ROLE_LABELS[code]}
                </option>
              ))}
            </select>
          </div>

          {showDivision && (
            <div>
              <label
                htmlFor="login-division"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                महाशाखा
              </label>
              <select
                id="login-division"
                value={divisionIndex}
                onChange={(e) => handleDivisionChange(Number(e.target.value))}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#f8fafc] text-slate-900 text-base focus:border-[#2554c7]"
              >
                {ORG.map((div, idx) => (
                  <option key={div.name} value={idx}>
                    {div.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {showBranch && (
            <div>
              <label
                htmlFor="login-branch"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                शाखा
              </label>
              <select
                id="login-branch"
                value={branchIndex}
                onChange={(e) => setBranchIndex(Number(e.target.value))}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#f8fafc] text-slate-900 text-base focus:border-[#2554c7]"
              >
                {branches.map((br, idx) => (
                  <option key={br} value={idx}>
                    {br}
                  </option>
                ))}
              </select>
            </div>
          )}

          {showOfficerName && (
            <div>
              <label
                htmlFor="login-officer-name"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                अधिकृतको नाम
              </label>
              <input
                id="login-officer-name"
                type="text"
                maxLength={80}
                value={officerName}
                onChange={(e) => {
                  setOfficerName(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="आफ्नो पूरा नाम लेख्नुहोस्"
                autoComplete="name"
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#f8fafc] text-slate-900 text-base placeholder:text-slate-400 focus:border-[#2554c7]"
              />
            </div>
          )}

          {errorMsg && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[48px] mt-2 py-3 px-6 rounded-full bg-[#2554c7] hover:bg-[#1d44a6] disabled:opacity-60 text-white text-base font-medium transition-colors shadow-sm"
          >
            {busy
              ? 'प्रवेश हुँदैछ…'
              : authUser
                ? 'प्रवेश गर्नुहोस्'
                : 'Google बाट प्रवेश गर्नुहोस्'}
          </button>
        </form>

        {authUser && (
          <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between gap-2 text-xs text-slate-600">
            <span className="truncate">{authUser.email}</span>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="text-[#2554c7] hover:underline whitespace-nowrap shrink-0 font-medium"
            >
              खाता बदल्नुहोस्
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
