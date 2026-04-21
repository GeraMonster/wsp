import { useState, useEffect } from 'react';
import { User, LogOut, UserCircle, Info, Settings, Shield } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/app/components/ui/dropdown-menu';
import { Button } from '@/app/components/ui/button';
import { Avatar, AvatarFallback } from '@/app/components/ui/avatar';
import { toast } from 'sonner';
import { supabase } from '@/utils/supabase/client';
import { projectId, publicAnonKey } from '@/utils/supabase/info';
import AccountSettings from '@/app/components/AccountSettings';
import AdminPanel from '@/app/components/AdminPanel';

interface UserMenuProps {
  accessToken: string;
  onLogout: () => void;
}

interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: string;
}

export default function UserMenu({ accessToken, onLogout }: UserMenuProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showAccountSettings, setShowAccountSettings] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      console.log('Fetching profile...');

      // Get user directly from Supabase client instead of server
      const { data: { user }, error } = await supabase.auth.getUser(accessToken);

      if (error || !user) {
        console.error('Error fetching user from Supabase:', error);
        // Fallback: try to get current session
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          setProfile({
            id: session.user.id,
            email: session.user.email || '',
            name: session.user.user_metadata?.name || 'Usuario',
            role: session.user.user_metadata?.role || 'user',
          });
        }
      } else {
        console.log('User data received:', user.id);
        setProfile({
          id: user.id,
          email: user.email || '',
          name: user.user_metadata?.name || 'Usuario',
          role: user.user_metadata?.role || 'user',
        });
      }
    } catch (error) {
      console.error('Error fetching user profile:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      toast.success('Sesión cerrada correctamente');
      onLogout();
    } catch (error) {
      console.error('Error during logout:', error);
      toast.error('Error al cerrar sesión');
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="relative h-9 w-9 rounded-full hover:bg-gray-100 transition-colors"
          >
            <Avatar className="h-9 w-9 border-2 border-gray-200 shadow-sm">
              <AvatarFallback className="bg-gradient-to-br from-blue-500 to-blue-600 text-white font-semibold text-sm">
                {profile ? getInitials(profile.name) : <User className="h-4 w-4" />}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-64 mr-4 mt-2" align="end">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-2 py-2">
            <div className="flex items-center gap-3">
              <Avatar className="h-12 w-12">
                <AvatarFallback className="bg-gradient-to-br from-blue-500 to-blue-600 text-white font-semibold text-base">
                  {profile ? getInitials(profile.name) : '?'}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col">
                <p className="text-sm font-semibold text-gray-900">
                  {profile?.name || 'Cargando...'}
                </p>
                <p className="text-xs text-gray-500">{profile?.email || ''}</p>
              </div>
            </div>
          </div>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        <DropdownMenuItem className="cursor-pointer py-2.5">
          <UserCircle className="mr-3 h-4 w-4 text-gray-500" />
          <div className="flex flex-col">
            <span className="text-sm font-medium">Cuenta</span>
            <span className="text-xs text-gray-500">
              {profile?.role === 'admin' ? 'Administrador' : 'Usuario'}
            </span>
          </div>
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() => setShowAccountSettings(true)}
          className="cursor-pointer py-2.5"
        >
          <Settings className="mr-3 h-4 w-4 text-gray-500" />
          <span className="text-sm font-medium">Editar credenciales</span>
        </DropdownMenuItem>

        {profile?.role === 'admin' && (
          <DropdownMenuItem
            onClick={() => setShowAdminPanel(true)}
            className="cursor-pointer py-2.5"
          >
            <Shield className="mr-3 h-4 w-4 text-blue-600" />
            <span className="text-sm font-medium text-blue-600">
              Panel de administrador
            </span>
          </DropdownMenuItem>
        )}

        <DropdownMenuItem className="cursor-pointer py-2.5">
          <Info className="mr-3 h-4 w-4 text-gray-500" />
          <div className="flex flex-col">
            <span className="text-sm font-medium">Información</span>
            <span className="text-xs text-gray-500">Versión 1.0.0</span>
          </div>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={handleLogout}
          className="cursor-pointer py-2.5 text-red-600 focus:text-red-600 focus:bg-red-50"
        >
          <LogOut className="mr-3 h-4 w-4" />
          <span className="text-sm font-medium">Cerrar sesión</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>

    {/* Account Settings Modal */}
    {profile && (
      <AccountSettings
        open={showAccountSettings}
        onClose={() => setShowAccountSettings(false)}
        accessToken={accessToken}
        currentEmail={profile.email}
        currentName={profile.name}
      />
    )}

    {/* Admin Panel Modal */}
    <AdminPanel
      open={showAdminPanel}
      onClose={() => setShowAdminPanel(false)}
      accessToken={accessToken}
    />
    </>
  );
}
