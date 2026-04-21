import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-640cdc31/health", (c) => {
  return c.json({ status: "ok" });
});

// Sign up endpoint - creates new user
app.post("/make-server-640cdc31/signup", async (c) => {
  try {
    const { email, password, name } = await c.req.json();

    if (!email || !password || !name) {
      return c.json({ error: "Email, contraseña y nombre son requeridos" }, 400);
    }

    if (password.length < 6) {
      return c.json({ error: "La contraseña debe tener al menos 6 caracteres" }, 400);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Check if this is the first user (will be admin)
    const { data: existingUsers } = await supabase.auth.admin.listUsers();
    const activeUsers = existingUsers?.users.filter(u => !u.user_metadata?.deleted) || [];
    const isFirstUser = activeUsers.length === 0;
    const role = isFirstUser ? 'admin' : 'user';

    console.log(`Creating user with role: ${role} (first user: ${isFirstUser})`);

    // Create user
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name, role },
      // Automatically confirm the user's email since an email server hasn't been configured.
      email_confirm: true,
    });

    if (error) {
      console.error('Error during user signup:', error);

      // Better error messages in Spanish
      let errorMsg = error.message;
      if (error.message.includes('already registered')) {
        errorMsg = 'Este correo ya está registrado';
      } else if (error.message.includes('invalid email')) {
        errorMsg = 'Correo electrónico inválido';
      }

      return c.json({ error: errorMsg }, 400);
    }

    console.log(`User created successfully: ${data.user.id}`);

    return c.json({
      user: {
        id: data.user.id,
        email: data.user.email,
        name: data.user.user_metadata?.name,
        role: data.user.user_metadata?.role,
      },
      message: `Cuenta creada exitosamente${isFirstUser ? ' (Administrador)' : ''}`
    });
  } catch (error) {
    console.error('Server error during signup:', error);
    return c.json({ error: 'Error interno del servidor durante el registro' }, 500);
  }
});

// Create test user (for development/testing)
app.post("/make-server-640cdc31/create-test-user", async (c) => {
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Create test user
    const { data, error } = await supabase.auth.admin.createUser({
      email: 'prueba@test.com',
      password: 'prueba123',
      user_metadata: { name: 'Usuario Prueba', role: 'user' },
      email_confirm: true,
    });

    if (error) {
      if (error.message.includes('already registered')) {
        return c.json({ message: 'La cuenta de prueba ya existe', email: 'prueba@test.com' });
      }
      return c.json({ error: error.message }, 400);
    }

    return c.json({
      message: 'Cuenta de prueba creada',
      email: 'prueba@test.com',
      password: 'prueba123',
      user: {
        id: data.user.id,
        email: data.user.email,
        name: data.user.user_metadata?.name,
        role: data.user.user_metadata?.role,
      }
    });
  } catch (error) {
    console.error('Error creating test user:', error);
    return c.json({ error: 'Error creando usuario de prueba' }, 500);
  }
});

// Verify auth middleware
const verifyAuth = async (c: any, next: any) => {
  try {
    const authHeader = c.req.header('Authorization');
    console.log('Auth header received:', authHeader ? 'present' : 'missing');

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return c.json({ error: 'Unauthorized - Invalid authorization header' }, 401);
    }

    const accessToken = authHeader.replace('Bearer ', '');
    console.log('Token extracted, length:', accessToken.length);

    // Create Supabase client with ANON_KEY
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
    );

    // Get the authenticated user by passing the JWT directly
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);

    if (error) {
      console.error('Supabase auth error:', error);
      return c.json({ error: 'Invalid JWT', details: error.message }, 401);
    }

    if (!user) {
      console.error('No user found with token');
      return c.json({ error: 'User not found' }, 401);
    }

    console.log('User authenticated:', user.id);
    c.set('user', user);
    await next();
  } catch (error) {
    console.error('Exception in verifyAuth:', error);
    return c.json({ error: 'Authentication failed', details: String(error) }, 500);
  }
};

// Get current user profile
app.get("/make-server-640cdc31/profile", verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    console.log('Profile endpoint - user:', user?.id);

    if (!user) {
      return c.json({ error: 'User not set in context' }, 500);
    }

    return c.json({
      id: user.id,
      email: user.email,
      name: user.user_metadata?.name,
      role: user.user_metadata?.role || 'user',
    });
  } catch (error) {
    console.error('Error in profile endpoint:', error);
    return c.json({ error: 'Failed to get profile' }, 500);
  }
});

// Update user profile
app.put("/make-server-640cdc31/profile", verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const { name } = await c.req.json();

    if (!name) {
      return c.json({ error: 'Name is required' }, 400);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data, error } = await supabase.auth.admin.updateUserById(
      user.id,
      { user_metadata: { ...user.user_metadata, name } }
    );

    if (error) {
      console.error('Error updating user profile:', error);
      return c.json({ error: error.message }, 400);
    }

    return c.json({
      id: data.user.id,
      email: data.user.email,
      name: data.user.user_metadata?.name,
      role: data.user.user_metadata?.role || 'user',
    });
  } catch (error) {
    console.error('Server error during profile update:', error);
    return c.json({ error: 'Internal server error during profile update' }, 500);
  }
});

// ==================== TEMPLATES ENDPOINTS ====================

// Get all templates for current user
app.get("/make-server-640cdc31/templates", verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const key = `user:${user.id}:templates`;

    const templates = await kv.get(key) || [];
    return c.json({ templates });
  } catch (error) {
    console.error('Error fetching templates:', error);
    return c.json({ error: 'Error fetching templates' }, 500);
  }
});

// Save template for current user
app.post("/make-server-640cdc31/templates", verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const template = await c.req.json();
    const key = `user:${user.id}:templates`;

    const templates = await kv.get(key) || [];
    templates.push({
      ...template,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    });

    await kv.set(key, templates);
    return c.json({ template: templates[templates.length - 1] });
  } catch (error) {
    console.error('Error saving template:', error);
    return c.json({ error: 'Error saving template' }, 500);
  }
});

// Update template
app.put("/make-server-640cdc31/templates/:id", verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const templateId = c.req.param('id');
    const updates = await c.req.json();
    const key = `user:${user.id}:templates`;

    const templates = await kv.get(key) || [];
    const index = templates.findIndex((t: any) => t.id === templateId);

    if (index === -1) {
      return c.json({ error: 'Template not found' }, 404);
    }

    templates[index] = { ...templates[index], ...updates };
    await kv.set(key, templates);

    return c.json({ template: templates[index] });
  } catch (error) {
    console.error('Error updating template:', error);
    return c.json({ error: 'Error updating template' }, 500);
  }
});

// Delete template
app.delete("/make-server-640cdc31/templates/:id", verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const templateId = c.req.param('id');
    const key = `user:${user.id}:templates`;

    const templates = await kv.get(key) || [];
    const filtered = templates.filter((t: any) => t.id !== templateId);

    await kv.set(key, filtered);
    return c.json({ success: true });
  } catch (error) {
    console.error('Error deleting template:', error);
    return c.json({ error: 'Error deleting template' }, 500);
  }
});

// ==================== SCHEDULED MESSAGES ENDPOINTS ====================

// Get all scheduled messages for current user
app.get("/make-server-640cdc31/scheduled-messages", verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const key = `user:${user.id}:scheduled_messages`;

    const messages = await kv.get(key) || [];
    return c.json({ messages });
  } catch (error) {
    console.error('Error fetching scheduled messages:', error);
    return c.json({ error: 'Error fetching scheduled messages' }, 500);
  }
});

// Save scheduled message for current user
app.post("/make-server-640cdc31/scheduled-messages", verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const message = await c.req.json();
    const key = `user:${user.id}:scheduled_messages`;

    const messages = await kv.get(key) || [];
    messages.push({
      ...message,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    });

    await kv.set(key, messages);
    return c.json({ message: messages[messages.length - 1] });
  } catch (error) {
    console.error('Error saving scheduled message:', error);
    return c.json({ error: 'Error saving scheduled message' }, 500);
  }
});

// Update scheduled message
app.put("/make-server-640cdc31/scheduled-messages/:id", verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const messageId = c.req.param('id');
    const updates = await c.req.json();
    const key = `user:${user.id}:scheduled_messages`;

    const messages = await kv.get(key) || [];
    const index = messages.findIndex((m: any) => m.id === messageId);

    if (index === -1) {
      return c.json({ error: 'Message not found' }, 404);
    }

    messages[index] = { ...messages[index], ...updates };
    await kv.set(key, messages);

    return c.json({ message: messages[index] });
  } catch (error) {
    console.error('Error updating scheduled message:', error);
    return c.json({ error: 'Error updating scheduled message' }, 500);
  }
});

// Delete scheduled message
app.delete("/make-server-640cdc31/scheduled-messages/:id", verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const messageId = c.req.param('id');
    const key = `user:${user.id}:scheduled_messages`;

    const messages = await kv.get(key) || [];
    const filtered = messages.filter((m: any) => m.id !== messageId);

    await kv.set(key, filtered);
    return c.json({ success: true });
  } catch (error) {
    console.error('Error deleting scheduled message:', error);
    return c.json({ error: 'Error deleting scheduled message' }, 500);
  }
});

// ==================== CONTACTS ENDPOINTS ====================

// Get all contacts for current user
app.get("/make-server-640cdc31/contacts", verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const key = `user:${user.id}:contacts`;

    const contacts = await kv.get(key) || [];
    return c.json({ contacts });
  } catch (error) {
    console.error('Error fetching contacts:', error);
    return c.json({ error: 'Error fetching contacts' }, 500);
  }
});

// Save contact for current user
app.post("/make-server-640cdc31/contacts", verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const contact = await c.req.json();
    const key = `user:${user.id}:contacts`;

    const contacts = await kv.get(key) || [];
    contacts.push({
      ...contact,
      id: crypto.randomUUID(),
    });

    await kv.set(key, contacts);
    return c.json({ contact: contacts[contacts.length - 1] });
  } catch (error) {
    console.error('Error saving contact:', error);
    return c.json({ error: 'Error saving contact' }, 500);
  }
});

// Delete contact
app.delete("/make-server-640cdc31/contacts/:id", verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const contactId = c.req.param('id');
    const key = `user:${user.id}:contacts`;

    const contacts = await kv.get(key) || [];
    const filtered = contacts.filter((ct: any) => ct.id !== contactId);

    await kv.set(key, filtered);
    return c.json({ success: true });
  } catch (error) {
    console.error('Error deleting contact:', error);
    return c.json({ error: 'Error deleting contact' }, 500);
  }
});

// ==================== ADMIN ENDPOINTS ====================

// Middleware to verify admin role
const verifyAdmin = async (c: any, next: any) => {
  const user = c.get('user');

  if (user.user_metadata?.role !== 'admin') {
    return c.json({ error: 'Unauthorized - Admin access required' }, 403);
  }

  await next();
};

// Get all users (admin only) - excludes soft deleted users
app.get("/make-server-640cdc31/admin/users", verifyAuth, verifyAdmin, async (c) => {
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data, error } = await supabase.auth.admin.listUsers();

    if (error) {
      console.error('Error listing users:', error);
      return c.json({ error: 'Error listing users' }, 500);
    }

    // Filter out soft deleted users and return complete user data
    const users = data.users
      .filter(user => !user.user_metadata?.deleted)
      .map(user => ({
        id: user.id,
        email: user.email,
        name: user.user_metadata?.name || 'Sin nombre',
        role: user.user_metadata?.role || 'user',
        created_at: user.created_at,
        user_metadata: user.user_metadata,
      }));

    return c.json({ users });
  } catch (error) {
    console.error('Error in admin users endpoint:', error);
    return c.json({ error: 'Error fetching users' }, 500);
  }
});

// Update user role (admin only)
app.put("/make-server-640cdc31/admin/users/:userId/role", verifyAuth, verifyAdmin, async (c) => {
  try {
    const userId = c.req.param('userId');
    const { role } = await c.req.json();

    if (!['user', 'admin'].includes(role)) {
      return c.json({ error: 'Invalid role' }, 400);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Get current user data
    const { data: userData, error: getUserError } = await supabase.auth.admin.getUserById(userId);

    if (getUserError) {
      console.error('Error getting user:', getUserError);
      return c.json({ error: 'User not found' }, 404);
    }

    // Update user metadata
    const { data, error } = await supabase.auth.admin.updateUserById(
      userId,
      {
        user_metadata: {
          ...userData.user.user_metadata,
          role
        }
      }
    );

    if (error) {
      console.error('Error updating user role:', error);
      return c.json({ error: error.message }, 400);
    }

    return c.json({ success: true });
  } catch (error) {
    console.error('Error in update role endpoint:', error);
    return c.json({ error: 'Error updating role' }, 500);
  }
});

// Soft delete user (move to trash) - admin only
app.delete("/make-server-640cdc31/admin/users/:userId", verifyAuth, verifyAdmin, async (c) => {
  try {
    const userId = c.req.param('userId');
    const currentUser = c.get('user');

    // Prevent deleting yourself
    if (userId === currentUser.id) {
      return c.json({ error: 'Cannot delete your own account' }, 400);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Get user data before "deleting"
    const { data: userData, error: getUserError } = await supabase.auth.admin.getUserById(userId);

    if (getUserError) {
      console.error('Error getting user:', getUserError);
      return c.json({ error: 'User not found' }, 404);
    }

    // Store in deleted users list (soft delete)
    const deletedUsers = await kv.get('deleted_users') || [];
    deletedUsers.push({
      ...userData.user,
      deleted_at: new Date().toISOString(),
      deleted_by: currentUser.id,
    });
    await kv.set('deleted_users', deletedUsers);

    // Disable user account (update metadata to mark as deleted)
    await supabase.auth.admin.updateUserById(userId, {
      user_metadata: {
        ...userData.user.user_metadata,
        deleted: true,
        deleted_at: new Date().toISOString()
      }
    });

    return c.json({ success: true });
  } catch (error) {
    console.error('Error in delete user endpoint:', error);
    return c.json({ error: 'Error deleting user' }, 500);
  }
});

// Get deleted users (admin only)
app.get("/make-server-640cdc31/admin/deleted-users", verifyAuth, verifyAdmin, async (c) => {
  try {
    const deletedUsers = await kv.get('deleted_users') || [];
    return c.json({ users: deletedUsers });
  } catch (error) {
    console.error('Error fetching deleted users:', error);
    return c.json({ error: 'Error fetching deleted users' }, 500);
  }
});

// Restore deleted user (admin only)
app.post("/make-server-640cdc31/admin/users/:userId/restore", verifyAuth, verifyAdmin, async (c) => {
  try {
    const userId = c.req.param('userId');

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Get user data
    const { data: userData, error: getUserError } = await supabase.auth.admin.getUserById(userId);

    if (getUserError) {
      console.error('Error getting user:', getUserError);
      return c.json({ error: 'User not found' }, 404);
    }

    // Restore user (remove deleted flag)
    const { deleted, deleted_at, ...cleanMetadata } = userData.user.user_metadata || {};
    await supabase.auth.admin.updateUserById(userId, {
      user_metadata: cleanMetadata
    });

    // Remove from deleted users list
    const deletedUsers = await kv.get('deleted_users') || [];
    const updated = deletedUsers.filter((u: any) => u.id !== userId);
    await kv.set('deleted_users', updated);

    return c.json({ success: true });
  } catch (error) {
    console.error('Error restoring user:', error);
    return c.json({ error: 'Error restoring user' }, 500);
  }
});

// Permanently delete user (admin only)
app.delete("/make-server-640cdc31/admin/users/:userId/permanent", verifyAuth, verifyAdmin, async (c) => {
  try {
    const userId = c.req.param('userId');
    const currentUser = c.get('user');

    // Prevent deleting yourself
    if (userId === currentUser.id) {
      return c.json({ error: 'Cannot delete your own account' }, 400);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Permanently delete from Supabase Auth
    const { error } = await supabase.auth.admin.deleteUser(userId);

    if (error) {
      console.error('Error deleting user:', error);
      return c.json({ error: error.message }, 400);
    }

    // Delete user data from KV store
    await kv.del(`user:${userId}:templates`);
    await kv.del(`user:${userId}:scheduled_messages`);
    await kv.del(`user:${userId}:contacts`);

    // Remove from deleted users list
    const deletedUsers = await kv.get('deleted_users') || [];
    const updated = deletedUsers.filter((u: any) => u.id !== userId);
    await kv.set('deleted_users', updated);

    return c.json({ success: true });
  } catch (error) {
    console.error('Error in permanent delete user endpoint:', error);
    return c.json({ error: 'Error deleting user permanently' }, 500);
  }
});

Deno.serve(app.fetch);