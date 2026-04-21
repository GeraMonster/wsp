import { useState, useEffect } from 'react';
import AutomatedMessageForm from '@/app/components/AutomatedMessageForm';
import LoginScreen from '@/app/components/LoginScreen';
import { Toaster } from '@/app/components/ui/sonner';
import { supabase } from '@/utils/supabase/client';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check for existing session
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();

      if (error) {
        console.error('Error checking session:', error);
        setIsLoading(false);
        return;
      }

      if (session?.access_token) {
        setAccessToken(session.access_token);
        setIsAuthenticated(true);
      }
    } catch (error) {
      console.error('Error during session check:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoginSuccess = (token: string, user: any) => {
    setAccessToken(token);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    setAccessToken(null);
    setIsAuthenticated(false);
  };

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-gradient-to-br from-gray-50 via-blue-50 to-gray-100">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-sm text-gray-600">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
        <Toaster position="top-center" />
      </>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-gradient-to-br from-gray-50 via-blue-50 to-gray-100">
      <AutomatedMessageForm accessToken={accessToken!} onLogout={handleLogout} />
      <Toaster position="top-center" />
    </div>
  );
}