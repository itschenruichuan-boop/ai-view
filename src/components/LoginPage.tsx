import React, { useState } from "react";
import { useStore } from "../store/useStore";
import { Lock, LogIn, ShieldCheck } from "lucide-react";

export const LoginPage: React.FC = () => {
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const login = useStore((state) => state.login);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const success = login(password);
    if (!success) {
      setError(true);
      setTimeout(() => setError(false), 2000);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#f8fafc]">
      <div className="w-full max-w-md p-8">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-xl shadow-blue-200 mb-4">
            <ShieldCheck size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">MindSchema Pro</h1>
          <p className="text-gray-500 text-sm mt-1">Structure Modeling & Data Engineering</p>
        </div>

        <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 px-1">
                Security Access
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-blue-500 transition-colors">
                  <Lock size={18} />
                </div>
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`block w-full pl-11 pr-4 py-3.5 bg-gray-50 border ${
                    error ? "border-red-500 ring-4 ring-red-50" : "border-gray-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                  } rounded-2xl text-gray-900 text-sm transition-all outline-none`}
                  placeholder="Enter your security key"
                  required
                />
              </div>
              {error && (
                <p className="text-red-500 text-[10px] font-bold mt-2 px-1 animate-pulse">
                  Invalid security key. Please try again.
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 bg-gray-900 hover:bg-black text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-gray-200 active:scale-[0.98]"
            >
              <LogIn size={18} />
              AUTHENTICATE
            </button>
          </form>
          
          <div className="mt-8 pt-6 border-t border-gray-50 text-center">
            <p className="text-[10px] text-gray-400 font-medium uppercase tracking-tighter">
              Protected by persistent session encryption
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
