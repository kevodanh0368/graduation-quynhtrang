import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';

interface AdminLoginProps {
  onAuthenticated: (token: string, username: string) => void;
  onBackToMain: () => void;
}

export function AdminLogin({
  onAuthenticated,
  onBackToMain,
}: AdminLoginProps) {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then(async (res) => {
        const text = await res.text();
        let data: { needsSetup?: boolean; error?: string } = {};
        try {
          data = JSON.parse(text) as { needsSetup?: boolean; error?: string };
        } catch {
          throw new Error(`HTTP ${res.status}`);
        }
        if (!active) return;
        if (!res.ok) {
          setError(data.error || `Không thể kết nối máy chủ (${res.status}).`);
          return;
        }
        setNeedsSetup(Boolean(data.needsSetup));
      })
      .catch(() => {
        if (!active) return;
        setError('Không thể kết nối máy chủ xác thực.');
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }

    setSubmitting(true);
    setError('');
    const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmedUser, password }),
      });
      const text = await res.text();
      let data: { token?: string; username?: string; error?: string } = {};
      try {
        data = JSON.parse(text) as {
          token?: string;
          username?: string;
          error?: string;
        };
      } catch {
        setError(`Máy chủ phản hồi không hợp lệ (${res.status}).`);
        return;
      }

      if (!res.ok || !data.token || !data.username) {
        if (res.status === 409) {
          setNeedsSetup(!needsSetup);
        }
        setError(data.error || 'Đăng nhập thất bại, vui lòng thử lại.');
        return;
      }

      onAuthenticated(data.token, data.username);
    } catch {
      setError('Lỗi kết nối, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[440px]">
        <section className="rounded-[28px] border-2 border-dashed border-[#d95b8c]/35 bg-white/95 px-6 py-8 sm:px-8 sm:py-9 shadow-[0_18px_45px_rgba(184,63,111,0.14)]">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#ffe6ef] text-[#b83f6f]">
            {needsSetup ? (
              <ShieldCheck className="w-6 h-6" />
            ) : (
              <Lock className="w-5 h-5" />
            )}
          </div>

          <h1 className="text-center text-2xl font-extrabold text-[#b83f6f]">
            {needsSetup ? 'Thiết lập tài khoản Admin' : 'Đăng nhập Admin'}
          </h1>

          <p className="mt-2 text-center text-xs leading-relaxed text-[#7c4d62]">
            {needsSetup
              ? 'Lần đầu mở trang quản trị: nhập tên đăng nhập và mật khẩu bạn muốn dùng (ví dụ: admin / admin) để kích hoạt và vào ngay.'
              : 'Nhập tài khoản quản trị để tạo link mời bạn bè và chỉnh sửa thiệp kỷ yếu.'}
          </p>

          {loadingStatus ? (
            <div className="py-10 text-center text-sm text-[#7c4d62]">
              Đang kiểm tra trạng thái xác thực...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="admin-username"
                  className="mb-1.5 block text-[13px] font-bold text-[#4a2434]"
                >
                  Tên đăng nhập
                </label>
                <input
                  id="admin-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Nhập tên đăng nhập (VD: admin)"
                  className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2.5 text-sm text-[#4a2434] placeholder:text-[#a2788a] focus:border-[#d95b8c] focus:outline-none focus:ring-2 focus:ring-[#f79ec0]/35"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-1.5 block text-[13px] font-bold text-[#4a2434]"
                >
                  Mật khẩu
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      needsSetup ? 'new-password' : 'current-password'
                    }
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Nhập mật khẩu..."
                    className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white py-2.5 pl-3.5 pr-11 text-sm text-[#4a2434] placeholder:text-[#a2788a] focus:border-[#d95b8c] focus:outline-none focus:ring-2 focus:ring-[#f79ec0]/35"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#7c4d62] hover:text-[#b83f6f] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-[12px] bg-[#fff0f6] border border-[#f79ec0] px-3.5 py-2 text-xs font-semibold text-[#b83f6f]"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-full bg-gradient-to-br from-[#f38ab3] to-[#d95b8c] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:brightness-105 disabled:opacity-60 cursor-pointer"
              >
                {submitting
                  ? 'Đang xác thực...'
                  : needsSetup
                    ? 'Thiết lập & Đăng nhập'
                    : 'Đăng nhập'}
              </button>
            </form>
          )}

          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={onBackToMain}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7c4d62] hover:text-[#b83f6f] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại trang thiệp chính</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
