import { useState } from 'react';
import { supabase } from '@/utils/supabase/client';
import { projectId, publicAnonKey } from '@/utils/supabase/info';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { Label } from '@/app/components/ui/label';
import { toast } from 'sonner';
import { MessageSquare, Loader2, Eye, EyeOff } from 'lucide-react';

interface LoginScreenProps {
  onLoginSuccess: (accessToken: string, user: any) => void;
}

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (isLogin) {
        // Login flow
        const { data, error } = await supabase.auth.signInWithPassword({
          email: formData.email,
          password: formData.password,
        });

        if (error) {
          console.error('Login error:', error);
          let errorMsg = '';

          if (error.message.includes('Invalid login credentials')) {
            errorMsg = 'Credenciales inválidas. ¿No tienes cuenta? Regístrate primero.';
          } else if (error.message.includes('Email not confirmed')) {
            errorMsg = 'Correo no confirmado. Revisa tu bandeja de entrada.';
          } else {
            errorMsg = `Error al iniciar sesión: ${error.message}`;
          }

          toast.error(errorMsg, { duration: 5000 });
          setIsLoading(false);
          return;
        }

        if (data.session?.access_token) {
          console.log('Login successful, token:', data.session.access_token.substring(0, 20) + '...');
          console.log('User:', data.user?.id);
          toast.success('¡Bienvenido!');
          onLoginSuccess(data.session.access_token, data.user);
        } else {
          console.error('No access token in session');
          toast.error('Error: No se recibió token de acceso');
        }
      } else {
        // Signup flow
        if (!formData.name) {
          toast.error('Por favor ingresa tu nombre');
          setIsLoading(false);
          return;
        }

        // Call server to create user
        const response = await fetch(
          `https://${projectId}.supabase.co/functions/v1/make-server-640cdc31/signup`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${publicAnonKey}`,
            },
            body: JSON.stringify({
              email: formData.email,
              password: formData.password,
              name: formData.name,
            }),
          }
        );

        const result = await response.json();

        if (!response.ok) {
          toast.error(result.error || 'Error al registrarse');
          setIsLoading(false);
          return;
        }

        const successMsg = result.message || '¡Cuenta creada exitosamente!';
        toast.success(`${successMsg} - Ahora puedes iniciar sesión`, {
          duration: 6000,
        });

        // Esperar un momento antes de cambiar al modo login
        setTimeout(() => {
          setIsLogin(true);
          setFormData({ email: formData.email, password: formData.password, name: '' });
        }, 1000);
      }
    } catch (error) {
      console.error('Error during authentication:', error);
      toast.error('Error de conexión. Por favor intenta de nuevo.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-gray-50 via-blue-50 to-gray-100 p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-2xl p-8 space-y-6">
          {/* Header */}
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg">
                <MessageSquare className="w-8 h-8 text-white" />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">
              {isLogin ? 'Bienvenido' : 'Crear Cuenta'}
            </h1>
            <p className="text-sm text-gray-500">
              {isLogin
                ? 'Inicia sesión para enviar mensajes automatizados'
                : 'Crea tu cuenta para comenzar a usar la plataforma'}
            </p>
            {isLogin && (
              <div className="mt-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-xs text-blue-700 text-center">
                  💡 <strong>Primera vez aquí?</strong> Haz clic en "Regístrate" abajo para crear tu cuenta
                </p>
              </div>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm font-medium text-gray-700">
                  Nombre completo
                </Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Juan Pérez"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="h-11"
                  required={!isLogin}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium text-gray-700">
                Correo electrónico
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="tu@email.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="h-11"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium text-gray-700">
                Contraseña
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="h-11 pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {!isLogin && (
                <p className="text-xs text-gray-500 mt-1">
                  Mínimo 6 caracteres
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl shadow-md"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {isLogin ? 'Iniciando sesión...' : 'Creando cuenta...'}
                </>
              ) : (
                <>{isLogin ? 'Iniciar Sesión' : 'Crear Cuenta'}</>
              )}
            </Button>
          </form>

          {/* Toggle */}
          <div className="text-center pt-4 border-t border-gray-200">
            <p className="text-sm text-gray-600">
              {isLogin ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?'}
              <button
                type="button"
                onClick={() => {
                  setIsLogin(!isLogin);
                  setFormData({ email: '', password: '', name: '' });
                }}
                className="ml-2 text-blue-600 font-medium hover:text-blue-700 transition-colors"
                disabled={isLoading}
              >
                {isLogin ? 'Regístrate' : 'Inicia sesión'}
              </button>
            </p>
          </div>
        </div>

        {/* Version info */}
        <div className="text-center mt-6">
          <p className="text-xs text-gray-500">Versión 1.0.0</p>
        </div>
      </div>
    </div>
  );
}
