import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { ArrowLeft, UserCheck, GraduationCap } from 'lucide-react';
import { FocusLensIcon, FocusLensWordmark } from '@/components/FocusLensBrand';
import { Button, Input } from '@/components/ui/primitives';
import { toast } from 'sonner';

export default function AuthPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [usnOrId, setUsnOrId] = useState('');
  const [role, setRole] = useState<'student' | 'proctor'>('student');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user =
        mode === 'login'
          ? await login(email, password)
          : await register({ full_name: fullName, email, password, role, usn_or_id: usnOrId });
      toast.success(`Welcome, ${user.full_name}`);
      navigate(user.role === 'proctor' ? '/proctor' : '/dashboard');
    } catch (err: any) {
      toast.error(err?.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string, demoPass: string) => {
    setLoading(true);
    try {
      const user = await login(demoEmail, demoPass);
      toast.success(`Signed in as ${user.full_name}`);
      navigate(user.role === 'proctor' ? '/proctor' : '/dashboard');
    } catch (err: any) {
      toast.error(err?.message || 'Could not sign in — ensure backend server is running');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-card flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-background border border-border rounded-xl p-6 shadow-sm">
        <button
          onClick={() => navigate('/')}
          className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-5"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </button>

        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-9 h-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
            <FocusLensIcon onDark className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-tight">
              <FocusLensWordmark className="font-bold" />
            </h1>
            <p className="text-xs text-muted-foreground">
              {mode === 'login' ? 'Sign in to Student or Proctor Portal' : 'Create a new examination account'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-muted rounded-lg mb-5">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`py-1.5 text-xs font-medium rounded-md transition ${
              mode === 'login' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`py-1.5 text-xs font-medium rounded-md transition ${
              mode === 'register' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <div>
                <label className="text-xs font-medium mb-1 block">Full Name</label>
                <Input
                  required
                  placeholder="e.g. Bhavani N S"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-medium mb-1 block">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'student' | 'proctor')}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="student">Student</option>
                    <option value="proctor">Proctor / Admin</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block">USN / Faculty ID</label>
                  <Input
                    placeholder="e.g. 4JD24CS043"
                    value={usnOrId}
                    onChange={(e) => setUsnOrId(e.target.value)}
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="text-xs font-medium mb-1 block">Email Address</label>
            <Input
              type="email"
              required
              placeholder="name@focuslens.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="text-xs font-medium mb-1 block">Password</label>
            <Input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </Button>
        </form>

        <div className="mt-6 pt-5 border-t border-border">
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-2.5">
            Quick Demo Access
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => handleDemoLogin('student@poseguard.edu', 'student123')}
            >
              <GraduationCap className="w-3.5 h-3.5" /> Demo Student
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => handleDemoLogin('proctor@poseguard.edu', 'proctor123')}
            >
              <UserCheck className="w-3.5 h-3.5" /> Demo Proctor
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
