import { useState } from 'react';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { Label } from '@/app/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/app/components/ui/dialog';
import { toast } from 'sonner';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { supabase } from '@/utils/supabase/client';
import { projectId } from '@/utils/supabase/info';

interface AccountSettingsProps {
  open: boolean;
  onClose: () => void;
  accessToken: string;
  currentEmail: string;
  currentName: string;
}

export default function AccountSettings({
  open,
  onClose,
  accessToken,
  currentEmail,
  currentName,
}: AccountSettingsProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: currentName,
    email: currentEmail,
    currentPassword: '',
    newPassword: '',
  });

  const handleSave = async () => {
    setIsLoading(true);

    try {
      // Update name via Supabase Auth
      if (formData.name !== currentName) {
        const { error } = await supabase.auth.updateUser({
          data: { name: formData.name },
        });

        if (error) {
          toast.error(`Error al actualizar el nombre: ${error.message}`);
          setIsLoading(false);
          return;
        }
      }

      // Update email if changed
      if (formData.email !== currentEmail) {
        const { error } = await supabase.auth.updateUser({
          email: formData.email,
        });

        if (error) {
          toast.error(`Error al actualizar correo: ${error.message}`);
          setIsLoading(false);
          return;
        }
      }

      // Update password if provided
      if (formData.newPassword) {
        if (formData.newPassword.length < 6) {
          toast.error('La nueva contraseña debe tener al menos 6 caracteres');
          setIsLoading(false);
          return;
        }

        const { error } = await supabase.auth.updateUser({
          password: formData.newPassword,
        });

        if (error) {
          toast.error(`Error al actualizar contraseña: ${error.message}`);
          setIsLoading(false);
          return;
        }
      }

      toast.success('Cuenta actualizada correctamente');
      onClose();
    } catch (error) {
      console.error('Error updating account:', error);
      toast.error('Error al actualizar la cuenta');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md" aria-describedby="account-settings-description">
        <DialogHeader>
          <DialogTitle>Configuración de cuenta</DialogTitle>
        </DialogHeader>
        <p id="account-settings-description" className="sr-only">
          Edita tu nombre, correo electrónico y contraseña
        </p>

        <div className="space-y-4 py-4">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="name">Nombre completo</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Tu nombre"
            />
          </div>

          {/* Email */}
          <div className="space-y-2">
            <Label htmlFor="email">Correo electrónico</Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="tu@email.com"
            />
          </div>

          {/* Divider */}
          <div className="border-t pt-4">
            <p className="text-sm font-medium text-gray-700 mb-3">
              Cambiar contraseña (opcional)
            </p>

            {/* New Password */}
            <div className="space-y-2">
              <Label htmlFor="newPassword">Nueva contraseña</Label>
              <div className="relative">
                <Input
                  id="newPassword"
                  type={showNewPassword ? 'text' : 'password'}
                  value={formData.newPassword}
                  onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <p className="text-xs text-gray-500">
                Mínimo 6 caracteres
              </p>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Guardando...
              </>
            ) : (
              'Guardar cambios'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
