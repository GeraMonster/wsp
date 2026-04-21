import { useState, useEffect } from 'react';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { Label } from '@/app/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/app/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/app/components/ui/select';
import { toast } from 'sonner';
import { Search, UserPlus, Trash2, Edit, Shield, User as UserIcon, AlertCircle, RotateCcw } from 'lucide-react';
import { projectId } from '@/utils/supabase/info';
import { supabase } from '@/utils/supabase/client';
import { cn } from '@/app/components/ui/utils';

interface AdminPanelProps {
  open: boolean;
  onClose: () => void;
  accessToken: string;
}

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  created_at: string;
  user_metadata?: {
    deleted?: boolean;
    deleted_at?: string;
    [key: string]: any;
  };
  deleted_at?: string;
}

export default function AdminPanel({ open, onClose, accessToken }: AdminPanelProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [deletedUsers, setDeletedUsers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState(false);
  const [activeTab, setActiveTab] = useState<'active' | 'deleted'>('active');

  useEffect(() => {
    if (open) {
      loadUsers();
      loadDeletedUsers();
    }
  }, [open]);

  const loadUsers = async () => {
    setIsLoading(true);
    setServerError(false);
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-640cdc31/admin/users`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      if (response.ok) {
        const { users: loadedUsers } = await response.json();
        // Filter out deleted users
        const activeUsers = loadedUsers.filter((u: User) => !u.user_metadata?.deleted);
        setUsers(activeUsers);
        setServerError(false);
      } else {
        const errorText = await response.text();
        console.error('Error loading users:', errorText);
        setServerError(true);
        toast.error('Error al cargar usuarios del servidor', {
          duration: 5000,
        });
      }
    } catch (error) {
      console.error('Error loading users:', error);
      setServerError(true);
      toast.error('Error al cargar usuarios', {
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadDeletedUsers = async () => {
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-640cdc31/admin/deleted-users`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      if (response.ok) {
        const { users: deleted } = await response.json();
        setDeletedUsers(deleted);
      }
    } catch (error) {
      console.error('Error loading deleted users:', error);
    }
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-640cdc31/admin/users/${userId}/role`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ role: newRole }),
        }
      );

      if (response.ok) {
        setUsers(users.map(u => u.id === userId ? { ...u, role: newRole } : u));
        toast.success('Rol actualizado correctamente');
      } else {
        toast.error('Error al actualizar rol');
      }
    } catch (error) {
      console.error('Error updating role:', error);
      toast.error('Error al actualizar rol');
    }
  };

  const handleDeleteUser = async (userId: string, userName: string) => {
    if (!confirm(`¿Estás seguro de eliminar al usuario "${userName}"? Se moverá a la papelera y podrá recuperarse.`)) {
      return;
    }

    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-640cdc31/admin/users/${userId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      if (response.ok) {
        setUsers(users.filter(u => u.id !== userId));
        loadDeletedUsers();
        toast.success('Usuario movido a la papelera');
      } else {
        toast.error('Error al eliminar usuario');
      }
    } catch (error) {
      console.error('Error deleting user:', error);
      toast.error('Error al eliminar usuario');
    }
  };

  const handleRestoreUser = async (userId: string, userName: string) => {
    if (!confirm(`¿Restaurar al usuario "${userName}"?`)) {
      return;
    }

    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-640cdc31/admin/users/${userId}/restore`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      if (response.ok) {
        setDeletedUsers(deletedUsers.filter(u => u.id !== userId));
        loadUsers();
        toast.success('Usuario restaurado correctamente');
      } else {
        toast.error('Error al restaurar usuario');
      }
    } catch (error) {
      console.error('Error restoring user:', error);
      toast.error('Error al restaurar usuario');
    }
  };

  const handlePermanentDelete = async (userId: string, userName: string) => {
    if (!confirm(`⚠️ ¿ELIMINAR PERMANENTEMENTE al usuario "${userName}"? Esta acción NO se puede deshacer.`)) {
      return;
    }

    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-640cdc31/admin/users/${userId}/permanent`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      if (response.ok) {
        setDeletedUsers(deletedUsers.filter(u => u.id !== userId));
        toast.success('Usuario eliminado permanentemente');
      } else {
        toast.error('Error al eliminar usuario');
      }
    } catch (error) {
      console.error('Error permanently deleting user:', error);
      toast.error('Error al eliminar usuario');
    }
  };

  const filteredUsers = (activeTab === 'active' ? users : deletedUsers).filter(
    (user) =>
      user.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-3xl max-h-[80vh] overflow-hidden flex flex-col" aria-describedby="admin-panel-description">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-blue-600" />
            Panel de Administrador
          </DialogTitle>
        </DialogHeader>
        <p id="admin-panel-description" className="sr-only">
          Administra usuarios, cambia roles y elimina cuentas
        </p>

        <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
          {/* Tabs */}
          <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => setActiveTab('active')}
              className={cn(
                "flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors",
                activeTab === 'active'
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              )}
            >
              Usuarios Activos ({users.length})
            </button>
            <button
              onClick={() => setActiveTab('deleted')}
              className={cn(
                "flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors",
                activeTab === 'deleted'
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              )}
            >
              Papelera ({deletedUsers.length})
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Buscar usuarios..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Users List */}
          <div className="flex-1 overflow-y-auto border rounded-lg">
            {isLoading ? (
              <div className="p-8 text-center text-gray-500">
                Cargando usuarios...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                No se encontraron usuarios
              </div>
            ) : (
              <div className="divide-y">
                {filteredUsers.map((user) => (
                  <div
                    key={user.id}
                    className="p-4 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 flex-1">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white font-semibold">
                          {user.name
                            .split(' ')
                            .map((n) => n[0])
                            .join('')
                            .toUpperCase()
                            .slice(0, 2)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 truncate">
                            {user.name}
                          </p>
                          <p className="text-sm text-gray-500 truncate">
                            {user.email}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {activeTab === 'active' ? (
                          <>
                            {/* Role selector */}
                            <Select
                              value={user.role}
                              onValueChange={(value) => handleRoleChange(user.id, value)}
                            >
                              <SelectTrigger className="w-36">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="user">
                                  <div className="flex items-center gap-2">
                                    <UserIcon className="w-4 h-4" />
                                    Usuario
                                  </div>
                                </SelectItem>
                                <SelectItem value="admin">
                                  <div className="flex items-center gap-2">
                                    <Shield className="w-4 h-4" />
                                    Administrador
                                  </div>
                                </SelectItem>
                              </SelectContent>
                            </Select>

                            {/* Delete button */}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteUser(user.id, user.name)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              title="Mover a papelera"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </>
                        ) : (
                          <>
                            {/* Restore button */}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRestoreUser(user.id, user.name)}
                              className="text-green-600 hover:text-green-700 hover:bg-green-50"
                              title="Restaurar usuario"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </Button>

                            {/* Permanent delete button */}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handlePermanentDelete(user.id, user.name)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              title="Eliminar permanentemente"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-between items-center pt-4 border-t">
          <p className="text-sm text-gray-600">
            Total: {filteredUsers.length} usuario(s)
          </p>
          <Button variant="outline" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
