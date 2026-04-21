import { useState, useEffect, useRef } from "react";
import {
  X,
  Upload,
  Search,
  User,
  Phone,
  MessageSquare,
  Calendar as CalendarIcon,
  Clock,
  FileText,
  Send,
  Camera,
  Plus,
  BookTemplate,
  FileUp,
  Edit,
  Save,
  List,
  Eye,
  Trash2,
  ListChecks,
  Users,
  Repeat,
  CalendarClock,
} from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Textarea } from "@/app/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { Checkbox } from "@/app/components/ui/checkbox";
import { Calendar } from "@/app/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/app/components/ui/popover";
import { TimePicker } from "@/app/components/TimePicker";
import { RepeatCarousel } from "@/app/components/RepeatCarousel";
import { format } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/app/components/ui/utils";
import { projectId } from "@/utils/supabase/info";
import UserMenu from "@/app/components/UserMenu";

interface Contact {
  id: string;
  name: string;
  phone: string;
  type?: "individual" | "group" | "multiple";
  groupId?: string;
  phones?: string[]; // For multiple numbers
}

interface Template {
  id: string;
  name: string;
  message: string;
  createdAt: Date;
}

interface ScheduledMessage {
  id: string;
  recipientName: string;
  whatsappNumber: string;
  message: string;
  scheduledDate?: Date;
  scheduledTime?: string;
  attachedFiles: { name: string; size: number }[];
  createdAt: Date;
  saveAsContact: boolean;
  // Repeat mode fields
  isRepeat?: boolean;
  repeatType?: "daily" | "hourly" | "weekday" | "monthday";
  repeatDayValue?: number;
  repeatHourValue?: number;
  repeatWeekdays?: number[];
  repeatMonthDay?: number;
  groupId?: string; // ID para agrupar mensajes repetitivos del mismo grupo
}

const mockContacts: Contact[] = [
  { id: "1", name: "María González", phone: "5551234567" },
  { id: "2", name: "Juan Pérez", phone: "5559876543" },
  { id: "3", name: "Ana Martínez", phone: "5555551234" },
  { id: "4", name: "Carlos López", phone: "5554443322" },
];

interface AutomatedMessageFormProps {
  accessToken: string;
  onLogout: () => void;
}

export default function AutomatedMessageForm({ accessToken, onLogout }: AutomatedMessageFormProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedContact, setSelectedContact] =
    useState<Contact | null>(null);
  const [recipientName, setRecipientName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [message, setMessage] = useState("");
  const [saveAsContact, setSaveAsContact] = useState(false);
  const [scheduledDate, setScheduledDate] = useState<
    Date | undefined
  >(new Date());

  // Initialize with current time
  const getCurrentTime = () => {
    const now = new Date();
    return `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
  };

  const [scheduledTime, setScheduledTime] =
    useState(getCurrentTime());
  const [attachedFiles, setAttachedFiles] = useState<File[]>(
    [],
  );
  const [filteredContacts, setFilteredContacts] = useState<
    Contact[]
  >([]);
  const [showContactDropdown, setShowContactDropdown] =
    useState(false);
  const [errors, setErrors] = useState<Record<string, string>>(
    {},
  );

  // Templates state
  const [templates, setTemplates] = useState<Template[]>([]);
  const [showSaveTemplateModal, setShowSaveTemplateModal] =
    useState(false);
  const [showTemplatesModal, setShowTemplatesModal] =
    useState(false);
  const [templateName, setTemplateName] = useState("");
  const [editingTemplate, setEditingTemplate] =
    useState<Template | null>(null);
  const [templatesTab, setTemplatesTab] = useState<"templates" | "repeats">("templates");

  // Scheduled Messages state
  const [scheduledMessages, setScheduledMessages] = useState<ScheduledMessage[]>([]);
  const [showScheduledModal, setShowScheduledModal] = useState(false);
  const [scheduledSearchQuery, setScheduledSearchQuery] = useState("");
  const [scheduledFilter, setScheduledFilter] = useState<"all" | "24hrs" | "week" | "month">("all");
  const [viewingMessage, setViewingMessage] = useState<ScheduledMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ScheduledMessage | null>(null);

  // Groups state
  const [showGroupsModal, setShowGroupsModal] = useState(false);
  const [groupModalType, setGroupModalType] = useState<"multiple" | "groupId">("multiple");
  const [groupName, setGroupName] = useState("");
  const [groupPhones, setGroupPhones] = useState<string[]>([""]);
  const [groupChatId, setGroupChatId] = useState("");
  const [savedGroups, setSavedGroups] = useState<Contact[]>([]);
  const [groupsSearchQuery, setGroupsSearchQuery] = useState("");
  const [editingGroup, setEditingGroup] = useState<Contact | null>(null);

  // Repeat mode state
  const [repeatMode, setRepeatMode] = useState(false);
  const [repeatType, setRepeatType] = useState<"daily" | "hourly" | "weekday" | "monthday">("daily");
  const [repeatDayValue, setRepeatDayValue] = useState(1); // For daily (1-30)
  const [repeatHourValue, setRepeatHourValue] = useState(1); // For hourly
  const [repeatWeekdays, setRepeatWeekdays] = useState<number[]>([]); // 0=Sunday, 6=Saturday
  const [repeatMonthDay, setRepeatMonthDay] = useState<Date | undefined>(undefined);
  
  // Cita mode state
  const [citaMode, setCitaMode] = useState(false);
  const [citaDefaultNumber, setCitaDefaultNumber] = useState("");
  const [citaEditMode, setCitaEditMode] = useState(false);
  
  // Refs for carousels
  const dayCarouselRef = useRef<HTMLDivElement>(null);
  const hourCarouselRef = useRef<HTMLDivElement>(null);

  // Load user data from server
  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const baseUrl = `https://${projectId}.supabase.co/functions/v1/make-server-640cdc31`;
      const headers = { Authorization: `Bearer ${accessToken}` };

      // Load templates
      const templatesRes = await fetch(`${baseUrl}/templates`, { headers });
      if (templatesRes.ok) {
        const { templates: loadedTemplates } = await templatesRes.json();
        setTemplates(loadedTemplates.map((t: any) => ({
          ...t,
          createdAt: new Date(t.createdAt)
        })));
      }

      // Load scheduled messages
      const messagesRes = await fetch(`${baseUrl}/scheduled-messages`, { headers });
      if (messagesRes.ok) {
        const { messages: loadedMessages } = await messagesRes.json();
        setScheduledMessages(loadedMessages.map((m: any) => ({
          ...m,
          createdAt: new Date(m.createdAt),
          scheduledDate: m.scheduledDate ? new Date(m.scheduledDate) : undefined
        })));
      }

      // Load contacts
      const contactsRes = await fetch(`${baseUrl}/contacts`, { headers });
      if (contactsRes.ok) {
        const { contacts: loadedContacts } = await contactsRes.json();
        // Combine loaded contacts with mock contacts
        setFilteredContacts([...mockContacts, ...loadedContacts]);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
      toast.error('Error al cargar los datos');
    }
  };

  // Helper functions to save to server
  const saveScheduledMessageToServer = async (message: ScheduledMessage) => {
    try {
      const baseUrl = `https://${projectId}.supabase.co/functions/v1/make-server-640cdc31`;
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      };

      const response = await fetch(`${baseUrl}/scheduled-messages`, {
        method: 'POST',
        headers,
        body: JSON.stringify(message),
      });

      if (!response.ok) {
        console.error('Error saving scheduled message to server');
      }
    } catch (error) {
      console.error('Error saving scheduled message:', error);
    }
  };

  const updateScheduledMessageOnServer = async (id: string, updates: Partial<ScheduledMessage>) => {
    try {
      const baseUrl = `https://${projectId}.supabase.co/functions/v1/make-server-640cdc31`;
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      };

      const response = await fetch(`${baseUrl}/scheduled-messages/${id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        console.error('Error updating scheduled message on server');
      }
    } catch (error) {
      console.error('Error updating scheduled message:', error);
    }
  };

  useEffect(() => {
    if (searchQuery.trim()) {
      const filtered = mockContacts.filter(
        (contact) =>
          contact.name
            .toLowerCase()
            .includes(searchQuery.toLowerCase()) ||
          contact.phone.includes(searchQuery),
      );
      setFilteredContacts(filtered);
      setShowContactDropdown(true);
    } else {
      setFilteredContacts([]);
      setShowContactDropdown(false);
    }
  }, [searchQuery]);

  const handleContactSelect = (contact: Contact) => {
    setSelectedContact(contact);
    setRecipientName(contact.name);
    setWhatsappNumber(contact.phone);
    setSearchQuery(contact.name);
    setShowContactDropdown(false);
  };

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      const validFiles = files.filter((file) => {
        const validTypes = [
          "application/pdf",
          "image/jpeg",
          "image/png",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ];
        const maxSize = 5 * 1024 * 1024; // 5MB
        return (
          validTypes.includes(file.type) && file.size <= maxSize
        );
      });

      if (validFiles.length !== files.length) {
        toast.error(
          "Algunos archivos no son válidos o exceden 5MB",
        );
      }

      setAttachedFiles([...attachedFiles, ...validFiles]);
    }
  };

  const removeFile = (index: number) => {
    setAttachedFiles(
      attachedFiles.filter((_, i) => i !== index),
    );
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!recipientName.trim()) {
      newErrors.recipientName = "El nombre es requerido";
    }

    if (!whatsappNumber.trim()) {
      newErrors.whatsappNumber = "El número es requerido";
    } else if (!/^\d{10}$/.test(whatsappNumber)) {
      newErrors.whatsappNumber = "Debe contener 10 dígitos";
    }

    if (!message.trim()) {
      newErrors.message = "El mensaje es requerido";
    }

    // Validate based on mode
    if (repeatMode) {
      // Validate repeat configuration
      if (repeatType === "weekday" && repeatWeekdays.length === 0) {
        newErrors.repeatWeekdays = "Selecciona al menos un día";
      }
      if (repeatType === "monthday" && !repeatMonthDay) {
        newErrors.repeatMonthDay = "Selecciona un día del mes";
      }
    } else {
      // Validate scheduled date/time
      if (!scheduledDate) {
        newErrors.scheduledDate = "La fecha es requerida";
      } else {
        // Validate date is not in the past
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const selectedDate = new Date(scheduledDate);
        selectedDate.setHours(0, 0, 0, 0);

        if (selectedDate < today) {
          newErrors.scheduledDate =
            "No se puede seleccionar una fecha pasada";
        }
      }

      if (!scheduledTime) {
        newErrors.scheduledTime = "La hora es requerida";
      } else if (scheduledDate) {
        // Validate time is not in the past if date is today
        const today = new Date();
        const selectedDate = new Date(scheduledDate);
        selectedDate.setHours(0, 0, 0, 0);
        const todayDate = new Date(today);
        todayDate.setHours(0, 0, 0, 0);

        if (selectedDate.getTime() === todayDate.getTime()) {
          const [hours, minutes] = scheduledTime
            .split(":")
            .map(Number);
          const selectedDateTime = new Date();
          selectedDateTime.setHours(hours, minutes, 0, 0);

          if (selectedDateTime <= today) {
            newErrors.scheduledTime =
              "No se puede seleccionar una hora pasada";
          }
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) {
      toast.error(
        "Por favor completa todos los campos requeridos",
      );
      return;
    }

    if (editingMessage) {
      // Check if editing a message that belongs to a group
      const isGroupMessage = editingMessage.groupId !== undefined;
      
      if (isGroupMessage) {
        // Update all messages in the group
        setScheduledMessages(
          scheduledMessages.map((msg) =>
            msg.groupId === editingMessage.groupId
              ? {
                  ...msg,
                  message, // Same message for all
                  scheduledDate: repeatMode ? undefined : scheduledDate,
                  scheduledTime: repeatMode ? undefined : scheduledTime,
                  saveAsContact,
                  attachedFiles: attachedFiles.map(f => ({ name: f.name, size: f.size })),
                  isRepeat: repeatMode,
                  repeatType: repeatMode ? repeatType : undefined,
                  repeatDayValue: repeatMode ? repeatDayValue : undefined,
                  repeatHourValue: repeatMode ? repeatHourValue : undefined,
                  repeatWeekdays: repeatMode ? repeatWeekdays : undefined,
                  repeatMonthDay: repeatMode && repeatMonthDay ? repeatMonthDay.getDate() : undefined,
                }
              : msg
          )
        );
        const count = scheduledMessages.filter(m => m.groupId === editingMessage.groupId).length;
        toast.success(`${count} mensajes repetitivos actualizados`);
      } else {
        // Update single message
        setScheduledMessages(
          scheduledMessages.map((msg) =>
            msg.id === editingMessage.id
              ? {
                  ...msg,
                  recipientName,
                  whatsappNumber,
                  message,
                  scheduledDate: repeatMode ? undefined : scheduledDate,
                  scheduledTime: repeatMode ? undefined : scheduledTime,
                  saveAsContact,
                  attachedFiles: attachedFiles.map(f => ({ name: f.name, size: f.size })),
                  isRepeat: repeatMode,
                  repeatType: repeatMode ? repeatType : undefined,
                  repeatDayValue: repeatMode ? repeatDayValue : undefined,
                  repeatHourValue: repeatMode ? repeatHourValue : undefined,
                  repeatWeekdays: repeatMode ? repeatWeekdays : undefined,
                  repeatMonthDay: repeatMode && repeatMonthDay ? repeatMonthDay.getDate() : undefined,
                }
              : msg
          )
        );
        toast.success(repeatMode ? "Mensaje repetitivo actualizado" : "Mensaje programado actualizado");
      }
      setEditingMessage(null);
      // Reset form
      setRecipientName("");
      setWhatsappNumber("");
      setMessage("");
      setScheduledDate(undefined);
      setScheduledTime(getCurrentTime());
      setAttachedFiles([]);
      setSaveAsContact(false);
      setSearchQuery("");
      setSelectedContact(null);
      setErrors({});
      setRepeatMode(false);
      setRepeatType("daily");
      setRepeatDayValue(1);
      setRepeatHourValue(1);
      setRepeatWeekdays([]);
      setRepeatMonthDay(undefined);
      // No reseteamos citaMode ni citaDefaultNumber para mantener la configuración
    } else {
      // Check if it's a group with multiple contacts
      if (selectedContact?.type === "multiple" && selectedContact.phones) {
        // Create a scheduled message for each phone number
        const groupId = Date.now().toString(); // ID único para el grupo
        const newMessages: ScheduledMessage[] = selectedContact.phones.map((phone, index) => ({
          id: `${groupId}-${index}`,
          recipientName: `${recipientName} - Contacto ${index + 1}`,
          whatsappNumber: phone,
          message,
          scheduledDate: repeatMode ? undefined : scheduledDate,
          scheduledTime: repeatMode ? undefined : scheduledTime,
          attachedFiles: attachedFiles.map(f => ({ name: f.name, size: f.size })),
          createdAt: new Date(),
          saveAsContact,
          isRepeat: repeatMode,
          repeatType: repeatMode ? repeatType : undefined,
          repeatDayValue: repeatMode ? repeatDayValue : undefined,
          repeatHourValue: repeatMode ? repeatHourValue : undefined,
          repeatWeekdays: repeatMode ? repeatWeekdays : undefined,
          repeatMonthDay: repeatMode && repeatMonthDay ? repeatMonthDay.getDate() : undefined,
          groupId: repeatMode ? groupId : undefined, // Solo asignar groupId si es repetitivo
        }));
        
        // If citaMode is active and citaDefaultNumber is set, create additional message for the default contact
        if (citaMode && citaDefaultNumber.trim()) {
          const citaMessage: ScheduledMessage = {
            id: Date.now().toString() + "-cita",
            recipientName: "Chat de Citas",
            whatsappNumber: citaDefaultNumber,
            message,
            scheduledDate: repeatMode ? undefined : scheduledDate,
            scheduledTime: repeatMode ? undefined : scheduledTime,
            attachedFiles: attachedFiles.map(f => ({ name: f.name, size: f.size })),
            createdAt: new Date(),
            saveAsContact: false,
            isRepeat: repeatMode,
            repeatType: repeatMode ? repeatType : undefined,
            repeatDayValue: repeatMode ? repeatDayValue : undefined,
            repeatHourValue: repeatMode ? repeatHourValue : undefined,
            repeatWeekdays: repeatMode ? repeatWeekdays : undefined,
            repeatMonthDay: repeatMode && repeatMonthDay ? repeatMonthDay.getDate() : undefined,
            groupId: repeatMode ? groupId : undefined,
          };
          newMessages.push(citaMessage);
        }
        
        setScheduledMessages([...scheduledMessages, ...newMessages]);

        // Save all messages to server
        newMessages.forEach(msg => saveScheduledMessageToServer(msg));

        const messageCount = citaMode && citaDefaultNumber.trim() ? newMessages.length : selectedContact.phones.length;
        if (citaMode && citaDefaultNumber.trim()) {
          toast.success(repeatMode ? `${messageCount} mensajes repetitivos programados (incluye cita)` : `${messageCount} mensajes programados exitosamente (incluye cita)`);
        } else {
          toast.success(repeatMode ? `${newMessages.length} mensajes repetitivos programados` : `${newMessages.length} mensajes programados exitosamente`);
        }
      } else {
        // Create single scheduled message
        const newMessage: ScheduledMessage = {
          id: Date.now().toString(),
          recipientName,
          whatsappNumber,
          message,
          scheduledDate: repeatMode ? undefined : scheduledDate,
          scheduledTime: repeatMode ? undefined : scheduledTime,
          attachedFiles: attachedFiles.map(f => ({ name: f.name, size: f.size })),
          createdAt: new Date(),
          saveAsContact,
          isRepeat: repeatMode,
          repeatType: repeatMode ? repeatType : undefined,
          repeatDayValue: repeatMode ? repeatDayValue : undefined,
          repeatHourValue: repeatMode ? repeatHourValue : undefined,
          repeatWeekdays: repeatMode ? repeatWeekdays : undefined,
          repeatMonthDay: repeatMode && repeatMonthDay ? repeatMonthDay.getDate() : undefined,
        };
        
        const messagesToAdd: ScheduledMessage[] = [newMessage];
        
        // If citaMode is active and citaDefaultNumber is set, create additional message for the default contact
        if (citaMode && citaDefaultNumber.trim()) {
          const citaMessage: ScheduledMessage = {
            id: Date.now().toString() + "-cita",
            recipientName: "Chat de Citas",
            whatsappNumber: citaDefaultNumber,
            message,
            scheduledDate: repeatMode ? undefined : scheduledDate,
            scheduledTime: repeatMode ? undefined : scheduledTime,
            attachedFiles: attachedFiles.map(f => ({ name: f.name, size: f.size })),
            createdAt: new Date(),
            saveAsContact: false,
            isRepeat: repeatMode,
            repeatType: repeatMode ? repeatType : undefined,
            repeatDayValue: repeatMode ? repeatDayValue : undefined,
            repeatHourValue: repeatMode ? repeatHourValue : undefined,
            repeatWeekdays: repeatMode ? repeatWeekdays : undefined,
            repeatMonthDay: repeatMode && repeatMonthDay ? repeatMonthDay.getDate() : undefined,
          };
          messagesToAdd.push(citaMessage);
        }
        
        setScheduledMessages([...scheduledMessages, ...messagesToAdd]);

        // Save all messages to server
        messagesToAdd.forEach(msg => saveScheduledMessageToServer(msg));

        if (citaMode && citaDefaultNumber.trim()) {
          toast.success(repeatMode ? "Mensajes repetitivos programados (destinatario + cita)" : "Mensajes programados exitosamente (destinatario + cita)");
        } else {
          toast.success(repeatMode ? "Mensaje repetitivo programado exitosamente" : "Mensaje programado exitosamente");
        }
      }
      // Reset form
      setRecipientName("");
      setWhatsappNumber("");
      setMessage("");
      setScheduledDate(undefined);
      setScheduledTime(getCurrentTime());
      setAttachedFiles([]);
      setSaveAsContact(false);
      setSearchQuery("");
      setSelectedContact(null);
      setErrors({});
      setRepeatMode(false);
      setRepeatType("daily");
      setRepeatDayValue(1);
      setRepeatHourValue(1);
      setRepeatWeekdays([]);
      setRepeatMonthDay(undefined);
      // No reseteamos citaMode ni citaDefaultNumber para mantener la configuración
    }
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  // Template functions
  const handleSaveTemplate = () => {
    if (!message.trim()) {
      toast.error(
        "Escribe un mensaje para guardar como plantilla",
      );
      return;
    }
    setShowSaveTemplateModal(true);
  };

  const confirmSaveTemplate = async () => {
    if (!templateName.trim()) {
      toast.error("Ingresa un nombre para la plantilla");
      return;
    }

    const baseUrl = `https://${projectId}.supabase.co/functions/v1/make-server-640cdc31`;
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    };

    try {
      if (editingTemplate) {
        // Update existing template
        const response = await fetch(`${baseUrl}/templates/${editingTemplate.id}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({ name: templateName, message }),
        });

        if (response.ok) {
          const { template } = await response.json();
          setTemplates(
            templates.map((t) =>
              t.id === editingTemplate.id
                ? { ...template, createdAt: new Date(template.createdAt) }
                : t
            )
          );
          toast.success("Plantilla actualizada");
          setEditingTemplate(null);
        } else {
          toast.error("Error al actualizar plantilla");
        }
      } else {
        // Create new template
        const response = await fetch(`${baseUrl}/templates`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ name: templateName, message }),
        });

        if (response.ok) {
          const { template } = await response.json();
          setTemplates([...templates, { ...template, createdAt: new Date(template.createdAt) }]);
          toast.success("Plantilla guardada");
        } else {
          toast.error("Error al guardar plantilla");
        }
      }
    } catch (error) {
      console.error('Error saving template:', error);
      toast.error("Error al guardar plantilla");
    }

    setTemplateName("");
    setShowSaveTemplateModal(false);
  };

  const handleLoadTemplate = (template: Template) => {
    setMessage(template.message);
    setShowTemplatesModal(false);
    toast.success(`Plantilla "${template.name}" cargada`);
  };

  const handleEditTemplate = (template: Template) => {
    setEditingTemplate(template);
    setMessage(template.message);
    setTemplateName(template.name);
    setShowTemplatesModal(false);
    setShowSaveTemplateModal(true);
  };

  const handleSendWithTemplate = (template: Template) => {
    setMessage(template.message);
    setShowTemplatesModal(false);
    toast.success(
      `Mensaje cargado. Completa los datos y envía.`,
    );
  };

  const handleDeleteTemplate = async (id: string) => {
    const baseUrl = `https://${projectId}.supabase.co/functions/v1/make-server-640cdc31`;
    const headers = { Authorization: `Bearer ${accessToken}` };

    try {
      const response = await fetch(`${baseUrl}/templates/${id}`, {
        method: 'DELETE',
        headers,
      });

      if (response.ok) {
        setTemplates(templates.filter((t) => t.id !== id));
        toast.success("Plantilla eliminada");
      } else {
        toast.error("Error al eliminar plantilla");
      }
    } catch (error) {
      console.error('Error deleting template:', error);
      toast.error("Error al eliminar plantilla");
    }
  };

  // Repeat Messages functions
  const getGroupedRepeatMessages = () => {
    const repeatMessages = scheduledMessages.filter(msg => msg.isRepeat);
    const grouped = new Map<string, ScheduledMessage[]>();
    
    repeatMessages.forEach(msg => {
      const key = msg.groupId || msg.id; // Si tiene groupId usa ese, sino usa su id (mensaje individual)
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key)!.push(msg);
    });
    
    return Array.from(grouped.values()).map(group => ({
      groupId: group[0].groupId || group[0].id,
      count: group.length,
      firstMessage: group[0],
    }));
  };

  const handleEditRepeatMessage = (groupId: string) => {
    const messages = scheduledMessages.filter(msg => 
      msg.groupId === groupId || msg.id === groupId
    );
    if (messages.length > 0) {
      const msg = messages[0];
      handleEditScheduledMessage(msg);
    }
  };

  const handleDeleteRepeatGroup = (groupId: string) => {
    const messagesToDelete = scheduledMessages.filter(msg => 
      msg.groupId === groupId || msg.id === groupId
    );
    
    if (messagesToDelete.length > 1) {
      if (confirm(`Se eliminarán ${messagesToDelete.length} mensajes programados. ¿Estás seguro?`)) {
        setScheduledMessages(scheduledMessages.filter(msg => 
          msg.groupId !== groupId && msg.id !== groupId
        ));
        toast.success(`${messagesToDelete.length} mensajes eliminados`);
      }
    } else {
      setScheduledMessages(scheduledMessages.filter(msg => 
        msg.groupId !== groupId && msg.id !== groupId
      ));
      toast.success("Mensaje repetitivo eliminado");
    }
  };

  // Scheduled Messages functions
  const getFilteredScheduledMessages = () => {
    let filtered = [...scheduledMessages];

    // Apply search filter
    if (scheduledSearchQuery.trim()) {
      filtered = filtered.filter(
        (msg) =>
          msg.recipientName.toLowerCase().includes(scheduledSearchQuery.toLowerCase()) ||
          msg.whatsappNumber.includes(scheduledSearchQuery)
      );
    }

    // Apply time filter
    const now = new Date();
    const next24hrs = new Date(now.getTime() + 86400000);
    const nextWeek = new Date(now.getTime() + 604800000);
    const nextMonth = new Date(now.getTime() + 2592000000);

    if (scheduledFilter === "24hrs") {
      filtered = filtered.filter((msg) => msg.scheduledDate && msg.scheduledDate <= next24hrs);
    } else if (scheduledFilter === "week") {
      filtered = filtered.filter((msg) => msg.scheduledDate && msg.scheduledDate <= nextWeek);
    } else if (scheduledFilter === "month") {
      filtered = filtered.filter((msg) => msg.scheduledDate && msg.scheduledDate <= nextMonth);
    }

    // Sort by scheduled date (put repeat messages at the end)
    return filtered.sort((a, b) => {
      if (a.isRepeat && !b.isRepeat) return 1;
      if (!a.isRepeat && b.isRepeat) return -1;
      if (a.isRepeat && b.isRepeat) return 0;
      if (!a.scheduledDate || !b.scheduledDate) return 0;
      return a.scheduledDate.getTime() - b.scheduledDate.getTime();
    });
  };

  const handleViewMessage = (msg: ScheduledMessage) => {
    setViewingMessage(msg);
  };

  const handleEditScheduledMessage = (msg: ScheduledMessage) => {
    setEditingMessage(msg);
    setRecipientName(msg.recipientName);
    setWhatsappNumber(msg.whatsappNumber);
    setMessage(msg.message);
    setSaveAsContact(msg.saveAsContact);
    
    // Load appropriate mode
    if (msg.isRepeat) {
      setRepeatMode(true);
      setRepeatType(msg.repeatType || "daily");
      if (msg.repeatDayValue) setRepeatDayValue(msg.repeatDayValue);
      if (msg.repeatHourValue) setRepeatHourValue(msg.repeatHourValue);
      if (msg.repeatWeekdays) setRepeatWeekdays(msg.repeatWeekdays);
      if (msg.repeatMonthDay) {
        const date = new Date();
        date.setDate(msg.repeatMonthDay);
        setRepeatMonthDay(date);
      }
    } else {
      setRepeatMode(false);
      setScheduledDate(msg.scheduledDate);
      setScheduledTime(msg.scheduledTime || getCurrentTime());
    }
    
    setShowScheduledModal(false);
    setShowTemplatesModal(false);
  };

  const handleDeleteScheduledMessage = async (id: string) => {
    const baseUrl = `https://${projectId}.supabase.co/functions/v1/make-server-640cdc31`;
    const headers = { Authorization: `Bearer ${accessToken}` };

    try {
      const response = await fetch(`${baseUrl}/scheduled-messages/${id}`, {
        method: 'DELETE',
        headers,
      });

      if (response.ok) {
        setScheduledMessages(scheduledMessages.filter((msg) => msg.id !== id));
        toast.success("Mensaje programado eliminado");
      } else {
        toast.error("Error al eliminar mensaje");
      }
    } catch (error) {
      console.error('Error deleting scheduled message:', error);
      toast.error("Error al eliminar mensaje");
    }
  };

  // Groups functions
  const handleSaveMultipleContacts = () => {
    if (!groupName.trim()) {
      toast.error("Ingresa un nombre para el grupo");
      return;
    }

    const validPhones = groupPhones.filter(phone => phone.trim() && /^\d{10}$/.test(phone.trim()));
    
    if (validPhones.length === 0) {
      toast.error("Ingresa al menos un número válido de 10 dígitos");
      return;
    }

    const newGroup: Contact = {
      id: Date.now().toString(),
      name: groupName,
      phone: validPhones[0], // First phone as primary
      type: "multiple",
      phones: validPhones,
    };

    setSavedGroups([...savedGroups, newGroup]);
    toast.success(`Grupo "${groupName}" guardado con ${validPhones.length} contactos`);
    
    // Reset
    setGroupName("");
    setGroupPhones([""]);
    setGroupModalType(null);
    setShowGroupsModal(false);
  };

  const handleSaveGroupId = () => {
    if (!groupName.trim()) {
      toast.error("Ingresa un nombre para el grupo");
      return;
    }

    if (!groupChatId.trim()) {
      toast.error("Ingresa el ID del grupo de WhatsApp");
      return;
    }

    // Validate group ID format: xxxxxxxxxx-xxxxxxxxxx@g.us or xxxxxxxxxxxxxxxxx@g.us
    const groupIdPattern = /^(\d{10}-\d{10}@g\.us|\d{17}@g\.us)$/;
    if (!groupIdPattern.test(groupChatId.trim())) {
      toast.error("Formato de ID inválido. Usa: xxxxxxxxxx-xxxxxxxxxx@g.us o xxxxxxxxxxxxxxxxx@g.us");
      return;
    }

    const newGroup: Contact = {
      id: Date.now().toString(),
      name: groupName,
      phone: groupChatId, // Store group ID as phone
      type: "group",
      groupId: groupChatId,
    };

    setSavedGroups([...savedGroups, newGroup]);
    toast.success(`Grupo de WhatsApp "${groupName}" guardado`);
    
    // Reset
    setGroupName("");
    setGroupChatId("");
    setGroupModalType(null);
    setShowGroupsModal(false);
  };

  const handleAddPhoneField = () => {
    setGroupPhones([...groupPhones, ""]);
  };

  const handleRemovePhoneField = (index: number) => {
    if (groupPhones.length > 1) {
      setGroupPhones(groupPhones.filter((_, i) => i !== index));
    }
  };

  const handlePhoneChange = (index: number, value: string) => {
    const newPhones = [...groupPhones];
    newPhones[index] = value.replace(/\D/g, "");
    setGroupPhones(newPhones);
  };

  const handleSelectGroup = (group: Contact) => {
    if (group.type === "multiple" && group.phones) {
      // For multiple contacts, set the first one and show info
      setRecipientName(group.name);
      setWhatsappNumber(group.phones[0]);
      setSearchQuery(group.name);
      setSelectedContact(group); // Store the full group
      toast.success(`Grupo seleccionado: ${group.phones.length} contactos. Al enviar se programará un mensaje para cada uno.`);
    } else if (group.type === "group" && group.groupId) {
      // For WhatsApp group
      setRecipientName(group.name);
      setWhatsappNumber(group.groupId);
      setSearchQuery(group.name);
      setSelectedContact(group);
      toast.success(`Grupo de WhatsApp seleccionado`);
    }
    setShowGroupsModal(false);
  };

  const handleDeleteGroup = (id: string) => {
    setSavedGroups(savedGroups.filter(g => g.id !== id));
    toast.success("Grupo eliminado");
  };

  const handleEditGroup = (group: Contact) => {
    setEditingGroup(group);
    setGroupName(group.name);
    
    if (group.type === "multiple" && group.phones) {
      setGroupModalType("multiple");
      setGroupPhones(group.phones);
      setGroupChatId("");
    } else if (group.type === "group" && group.groupId) {
      setGroupModalType("groupId");
      setGroupChatId(group.groupId);
      setGroupPhones([""]);
    }
  };

  const handleUpdateGroup = () => {
    if (!editingGroup) return;

    if (groupModalType === "multiple") {
      if (!groupName.trim()) {
        toast.error("Ingresa un nombre para el grupo");
        return;
      }

      const validPhones = groupPhones.filter(phone => phone.trim() && /^\d{10}$/.test(phone.trim()));
      
      if (validPhones.length === 0) {
        toast.error("Ingresa al menos un número válido de 10 dígitos");
        return;
      }

      const updatedGroup: Contact = {
        ...editingGroup,
        name: groupName,
        phone: validPhones[0],
        phones: validPhones,
      };

      setSavedGroups(savedGroups.map(g => g.id === editingGroup.id ? updatedGroup : g));
      toast.success(`Grupo "${groupName}" actualizado con ${validPhones.length} contactos`);
    } else {
      if (!groupName.trim()) {
        toast.error("Ingresa un nombre para el grupo");
        return;
      }

      if (!groupChatId.trim()) {
        toast.error("Ingresa el ID del grupo de WhatsApp");
        return;
      }

      const groupIdPattern = /^(\d{10}-\d{10}@g\.us|\d{17}@g\.us)$/;
      if (!groupIdPattern.test(groupChatId.trim())) {
        toast.error("Formato de ID inválido. Usa: xxxxxxxxxx-xxxxxxxxxx@g.us o xxxxxxxxxxxxxxxxx@g.us");
        return;
      }

      const updatedGroup: Contact = {
        ...editingGroup,
        name: groupName,
        phone: groupChatId,
        groupId: groupChatId,
      };

      setSavedGroups(savedGroups.map(g => g.id === editingGroup.id ? updatedGroup : g));
      toast.success(`Grupo de WhatsApp "${groupName}" actualizado`);
    }

    // Reset
    setGroupName("");
    setGroupPhones([""]);
    setGroupChatId("");
    setEditingGroup(null);
  };

  const handleCancelGroupEdit = () => {
    setGroupName("");
    setGroupPhones([""]);
    setGroupChatId("");
    setEditingGroup(null);
    setGroupModalType("multiple");
  };

  const getFilteredGroups = () => {
    if (!groupsSearchQuery.trim()) {
      return savedGroups;
    }
    return savedGroups.filter(group =>
      group.name.toLowerCase().includes(groupsSearchQuery.toLowerCase()) ||
      (group.phones && group.phones.some(phone => phone.includes(groupsSearchQuery))) ||
      (group.groupId && group.groupId.includes(groupsSearchQuery))
    );
  };

  if (!isOpen) return null;

  return (
    <div className="h-full w-full flex flex-col bg-white">
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50 flex-shrink-0">
          <div className="flex items-center gap-3">
            <h2 className="text-lg sm:text-xl font-medium text-gray-900">
              Nuevo mensaje
            </h2>
            <UserMenu accessToken={accessToken} onLogout={onLogout} />
          </div>
          <button
            onClick={() => setShowScheduledModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
            title="Ver mensajes programados"
          >
            <ListChecks className="w-4 h-4" />
            <span className="hidden sm:inline">Programados</span>
          </button>
        </div>

        {/* Form Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3 sm:py-4">
          <div className="space-y-3">
            {/* Contact Search */}
            <div className="relative">
              <div className="flex items-center justify-between mb-1.5">
                <Label
                  htmlFor="search"
                  className="text-xs text-gray-600"
                >
                  Buscar contacto
                </Label>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setShowGroupsModal(true)}
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                    title="Gestionar grupos"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Grupos</span>
                  </button>
                  <button
                    onClick={() => setRepeatMode(!repeatMode)}
                    className={cn(
                      "text-xs flex items-center gap-1 transition-colors",
                      repeatMode 
                        ? "text-green-600 hover:text-green-700" 
                        : "text-blue-600 hover:text-blue-700"
                    )}
                    title="Mensajes repetitivos"
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    <span>Repetir</span>
                    {repeatMode && (
                      <span className="ml-1 text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full">
                        Activo
                      </span>
                    )}
                  </button>
                  <button
                    onClick={() => setCitaMode(!citaMode)}
                    className={cn(
                      "text-xs flex items-center gap-1 transition-colors",
                      citaMode 
                        ? "text-purple-600 hover:text-purple-700" 
                        : "text-blue-600 hover:text-blue-700"
                    )}
                    title="Programar cita"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>Cita</span>
                    {citaMode && (
                      <span className="ml-1 text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-full">
                        Activo
                      </span>
                    )}
                  </button>
                </div>
              </div>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  id="search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) =>
                    setSearchQuery(e.target.value)
                  }
                  placeholder="Buscar Contacto"
                  className="pl-9 h-9 text-sm border-gray-200 focus:border-blue-500 focus:ring-blue-500/20"
                />
              </div>

              {showContactDropdown &&
                filteredContacts.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto">
                    {filteredContacts.map((contact) => (
                      <button
                        key={contact.id}
                        onClick={() =>
                          handleContactSelect(contact)
                        }
                        className="w-full px-3 py-2 text-left hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-0"
                      >
                        <div className="font-medium text-gray-900 text-xs">
                          {contact.name}
                        </div>
                        <div className="text-xs text-gray-500">
                          {contact.phone}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
            </div>

            {/* Cita Mode - Default Contact/Group */}
            {citaMode && (
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-xs text-purple-900 font-medium">
                    Chat predefinido para citas
                  </Label>
                  <button
                    onClick={() => {
                      if (citaEditMode && citaDefaultNumber.trim()) {
                        toast.success("Chat predefinido guardado");
                      }
                      setCitaEditMode(!citaEditMode);
                    }}
                    className="text-xs text-purple-600 hover:text-purple-700 flex items-center gap-1"
                    title={citaEditMode ? "Bloquear edición" : "Editar"}
                  >
                    {citaEditMode ? (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        <span>Guardar</span>
                      </>
                    ) : (
                      <>
                        <Edit className="w-3.5 h-3.5" />
                        <span>Editar</span>
                      </>
                    )}
                  </button>
                </div>
                <Input
                  type="text"
                  value={citaDefaultNumber}
                  onChange={(e) => setCitaDefaultNumber(e.target.value)}
                  placeholder="Número o ID de grupo para citas"
                  disabled={!citaEditMode}
                  className={cn(
                    "h-9 text-sm border-purple-200 focus:border-purple-500 focus:ring-purple-500/20",
                    !citaEditMode && "bg-purple-100/50 cursor-not-allowed text-gray-600"
                  )}
                />
                <p className="text-[10px] text-purple-600 mt-1.5 italic">
                  El mensaje se enviará tanto al destinatario seleccionado como a este chat predefinido
                </p>
              </div>
            )}

            {/* Contacto Section */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2 text-gray-700">
                  <User className="w-4 h-4" />
                  <span className="text-xs font-medium">
                    Contacto
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      const input =
                        document.createElement("input");
                      input.type = "file";
                      input.accept = ".csv,.xlsx";
                      input.onchange = (e) => {
                        const file = (
                          e.target as HTMLInputElement
                        ).files?.[0];
                        if (file) {
                          toast.success(
                            `Importando contactos de ${file.name}`,
                          );
                        }
                      };
                      input.click();
                    }}
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                    title="Importar contactos"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <span>Importar</span>
                  </button>
                  <button
                    onClick={() => {
                      setTemplatesTab("templates");
                      setShowTemplatesModal(true);
                    }}
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                    title="Ver plantillas"
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>Plantillas</span>
                  </button>
                  <button
                    onClick={handleSaveTemplate}
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                    title="Guardar como plantilla"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Guardar</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 mb-2">
                <Checkbox
                  id="saveContact"
                  checked={saveAsContact}
                  onCheckedChange={(checked) =>
                    setSaveAsContact(checked as boolean)
                  }
                  className="h-3.5 w-3.5"
                />
                <label
                  htmlFor="saveContact"
                  className="text-xs text-gray-500 italic cursor-pointer"
                >
                  Marca la casilla para guardar contacto
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <Input
                    id="recipientName"
                    type="text"
                    value={recipientName}
                    onChange={(e) =>
                      setRecipientName(e.target.value)
                    }
                    placeholder="Nombre completo"
                    className={`h-9 text-sm border-gray-200 focus:border-blue-500 focus:ring-blue-500/20 ${
                      errors.recipientName
                        ? "border-red-300"
                        : ""
                    }`}
                  />
                  {errors.recipientName && (
                    <p className="text-xs text-red-500 mt-0.5">
                      {errors.recipientName}
                    </p>
                  )}
                </div>

                <div>
                  <Input
                    id="whatsappNumber"
                    type="tel"
                    value={whatsappNumber}
                    onChange={(e) =>
                      setWhatsappNumber(
                        e.target.value.replace(/\D/g, ""),
                      )
                    }
                    placeholder="WhatsApp"
                    maxLength={10}
                    className={`h-9 text-sm border-gray-200 focus:border-blue-500 focus:ring-blue-500/20 ${
                      errors.whatsappNumber
                        ? "border-red-300"
                        : ""
                    }`}
                  />
                  {errors.whatsappNumber && (
                    <p className="text-xs text-red-500 mt-0.5">
                      {errors.whatsappNumber}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Programar Section - Inline Layout or Repeat Configuration */}
            {!repeatMode ? (
              <div>
                <div className="flex items-center gap-2 text-gray-700 mb-1.5">
                  <CalendarIcon className="w-4 h-4" />
                  <span className="text-xs font-medium">
                    Programar
                  </span>
                </div>

                <div className="flex gap-2.5">
                  <div className="flex-1 relative">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full h-9 justify-start text-left text-sm font-normal",
                            !scheduledDate && "text-gray-500",
                            errors.scheduledDate &&
                              "border-red-300",
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {scheduledDate
                            ? format(scheduledDate, "dd/MM/yyyy")
                            : "dd/mm/aaaa"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="w-auto p-0"
                        align="start"
                        aria-describedby={undefined}
                      >
                        <Calendar
                          mode="single"
                          selected={scheduledDate}
                          onSelect={setScheduledDate}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    {errors.scheduledDate && (
                      <p className="text-xs text-red-500 mt-0.5">
                        {errors.scheduledDate}
                      </p>
                    )}
                  </div>

                  <div className="flex-1 relative">
                    <TimePicker
                      value={scheduledTime}
                      onChange={(time) => setScheduledTime(time)}
                      error={!!errors.scheduledTime}
                      date={scheduledDate}
                      onDateChange={setScheduledDate}
                    />
                    {errors.scheduledTime && (
                      <p className="text-xs text-red-500 mt-0.5">
                        {errors.scheduledTime}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-2 text-gray-700 mb-1.5">
                  <Repeat className="w-4 h-4" />
                  <span className="text-xs font-medium">
                    Configuración de repetición
                  </span>
                </div>

                {/* Repeat Type Selector */}
                <div className="mb-3">
                  <div className="grid grid-cols-4 gap-1.5 p-1 bg-gray-100 rounded-lg">
                    <button
                      onClick={() => setRepeatType("daily")}
                      className={cn(
                        "px-2 py-1.5 text-[10px] font-medium rounded transition-all",
                        repeatType === "daily"
                          ? "bg-white text-blue-600 shadow-sm"
                          : "text-gray-600 hover:text-gray-900"
                      )}
                    >
                      Por día
                    </button>
                    <button
                      onClick={() => setRepeatType("hourly")}
                      className={cn(
                        "px-2 py-1.5 text-[10px] font-medium rounded transition-all",
                        repeatType === "hourly"
                          ? "bg-white text-blue-600 shadow-sm"
                          : "text-gray-600 hover:text-gray-900"
                      )}
                    >
                      Cada hrs
                    </button>
                    <button
                      onClick={() => setRepeatType("weekday")}
                      className={cn(
                        "px-2 py-1.5 text-[10px] font-medium rounded transition-all",
                        repeatType === "weekday"
                          ? "bg-white text-blue-600 shadow-sm"
                          : "text-gray-600 hover:text-gray-900"
                      )}
                    >
                      Día sem
                    </button>
                    <button
                      onClick={() => setRepeatType("monthday")}
                      className={cn(
                        "px-2 py-1.5 text-[10px] font-medium rounded transition-all",
                        repeatType === "monthday"
                          ? "bg-white text-blue-600 shadow-sm"
                          : "text-gray-600 hover:text-gray-900"
                      )}
                    >
                      Día mes
                    </button>
                  </div>
                </div>

                {/* Repeat Configuration based on type */}
                {repeatType === "daily" && (
                  <div>
                    <Label className="text-xs text-gray-600 mb-2 block">
                      Cada cuántos días (1-30)
                    </Label>
                    <RepeatCarousel
                      value={repeatDayValue}
                      onChange={setRepeatDayValue}
                      min={1}
                      max={30}
                      label="días"
                    />
                    <p className="text-xs text-gray-500 mt-2 text-center">
                      Se repetirá cada {repeatDayValue} {repeatDayValue === 1 ? "día" : "días"}
                    </p>
                  </div>
                )}

                {repeatType === "hourly" && (
                  <div>
                    <Label className="text-xs text-gray-600 mb-2 block">
                      Cada cuántas horas (1-24)
                    </Label>
                    <RepeatCarousel
                      value={repeatHourValue}
                      onChange={setRepeatHourValue}
                      min={1}
                      max={24}
                      label="hrs"
                    />
                    <p className="text-xs text-gray-500 mt-2 text-center">
                      Se repetirá cada {repeatHourValue} {repeatHourValue === 1 ? "hora" : "horas"}
                    </p>
                  </div>
                )}

                {repeatType === "weekday" && (
                  <div>
                    <Label className="text-xs text-gray-600 mb-2 block">
                      Selecciona los días de la semana
                    </Label>
                    <div className="flex justify-center gap-2 py-4">
                      {["D", "L", "M", "X", "J", "V", "S"].map((day, index) => {
                        const isSelected = repeatWeekdays.includes(index);
                        return (
                          <button
                            key={index}
                            onClick={() => {
                              if (isSelected) {
                                setRepeatWeekdays(repeatWeekdays.filter(d => d !== index));
                              } else {
                                setRepeatWeekdays([...repeatWeekdays, index].sort());
                              }
                            }}
                            className={cn(
                              "w-10 h-10 rounded-full text-sm font-medium transition-all",
                              isSelected
                                ? "bg-blue-600 text-white shadow-md"
                                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                            )}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                    <p className={cn(
                      "text-xs text-center mt-2",
                      errors.repeatWeekdays ? "text-red-500" : "text-gray-500"
                    )}>
                      {repeatWeekdays.length === 0 
                        ? errors.repeatWeekdays || "Selecciona al menos un día" 
                        : `Se repetirá los días: ${repeatWeekdays.map(d => ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"][d]).join(", ")}`
                      }
                    </p>
                  </div>
                )}

                {repeatType === "monthday" && (
                  <div>
                    <Label className="text-xs text-gray-600 mb-2 block">
                      Selecciona el día del mes
                    </Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full h-9 justify-start text-left text-sm font-normal",
                            !repeatMonthDay && "text-gray-500",
                            errors.repeatMonthDay && "border-red-300"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {repeatMonthDay
                            ? `Día ${repeatMonthDay.getDate()} de cada mes`
                            : "Seleccionar día"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="w-auto p-0"
                        align="start"
                        aria-describedby={undefined}
                      >
                        <Calendar
                          mode="single"
                          selected={repeatMonthDay}
                          onSelect={setRepeatMonthDay}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    {errors.repeatMonthDay && (
                      <p className="text-xs text-red-500 mt-2">
                        {errors.repeatMonthDay}
                      </p>
                    )}
                    {repeatMonthDay && repeatMonthDay.getDate() > 28 && (
                      <p className="text-xs text-amber-600 mt-2 flex items-start gap-1">
                        <span>⚠️</span>
                        <span>
                          En meses con menos días, se enviará el último día del mes
                        </span>
                      </p>
                    )}
                    {repeatMonthDay && (
                      <p className="text-xs text-gray-500 mt-2">
                        Se repetirá el día {repeatMonthDay.getDate()} de cada mes
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Message Section */}
            <div>
              <div className="flex items-center gap-2 text-gray-700 mb-1.5">
                <MessageSquare className="w-4 h-4" />
                <span className="text-xs font-medium">
                  Mensaje
                </span>
              </div>

              {/* Attached Files - Show above message box */}
              {attachedFiles.length > 0 && (
                <div className="mb-2 space-y-1.5">
                  {attachedFiles.map((file, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between bg-gray-50 p-2 rounded-lg"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5 text-gray-500" />
                        <div>
                          <p className="text-xs font-medium text-gray-700">
                            {file.name}
                          </p>
                          <p className="text-xs text-gray-500">
                            {(file.size / 1024).toFixed(2)} KB
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => removeFile(index)}
                        className="p-1 hover:bg-gray-200 rounded transition-colors"
                      >
                        <X className="w-3.5 h-3.5 text-gray-500" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Message Input with Actions */}
              <div className="flex items-end gap-2">
                <input
                  id="fileUpload"
                  type="file"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                  accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx"
                />

                {/* Plus Button - Adjuntos */}
                <button
                  onClick={() =>
                    document
                      .getElementById("fileUpload")
                      ?.click()
                  }
                  className="flex-shrink-0 w-10 h-10 bg-white border border-gray-200 hover:bg-gray-50 rounded-full flex items-center justify-center transition-colors"
                  title="Adjuntos"
                >
                  <Plus className="w-5 h-5 text-gray-600" />
                </button>

                {/* Message Textarea */}
                <div className="flex-1 relative">
                  <Textarea
                    id="message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Escribe tu mensaje aquí..."
                    rows={3}
                    className={`resize-none text-sm border-gray-200 focus:border-blue-500 focus:ring-blue-500/20 rounded-lg ${
                      errors.message ? "border-red-300" : ""
                    }`}
                  />
                  {errors.message && (
                    <p className="text-xs text-red-500 mt-0.5">
                      {errors.message}
                    </p>
                  )}
                </div>

                {/* Camera Button - Tomar foto */}
                <input
                  id="cameraUpload"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  onClick={() =>
                    document
                      .getElementById("cameraUpload")
                      ?.click()
                  }
                  className="flex-shrink-0 w-10 h-10 bg-white border border-gray-200 hover:bg-gray-50 rounded-full flex items-center justify-center transition-colors"
                  title="Tomar foto"
                >
                  <Camera className="w-5 h-5 text-gray-600" />
                </button>

                {/* Send Button - Guardar */}
                <button
                  onClick={handleSubmit}
                  className="flex-shrink-0 w-10 h-10 bg-blue-600 hover:bg-blue-700 rounded-full flex items-center justify-center transition-colors"
                  title="Guardar"
                >
                  <Send className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Save Template Modal */}
      {showSaveTemplateModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setShowSaveTemplateModal(false)}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md m-4" role="dialog" aria-labelledby="save-template-title" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-gray-200">
              <h3 id="save-template-title" className="text-lg font-medium text-gray-900">
                {editingTemplate
                  ? "Actualizar plantilla"
                  : "Guardar plantilla"}
              </h3>
            </div>
            <div className="px-5 py-4">
              <Label
                htmlFor="templateName"
                className="text-sm text-gray-700 mb-2 block"
              >
                Nombre de la plantilla
              </Label>
              <Input
                id="templateName"
                type="text"
                value={templateName}
                onChange={(e) =>
                  setTemplateName(e.target.value)
                }
                placeholder="Ej: Recordatorio de cita"
                className="h-10 text-sm border-gray-200 focus:border-blue-500 focus:ring-blue-500/20"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") confirmSaveTemplate();
                }}
              />
            </div>
            <div className="px-5 py-4 border-t border-gray-200 flex items-center justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowSaveTemplateModal(false);
                  setTemplateName("");
                  setEditingTemplate(null);
                }}
                className="h-9 text-sm"
              >
                Cancelar
              </Button>
              {editingTemplate && (
                <Button
                  onClick={() => {
                    handleDeleteTemplate(editingTemplate.id);
                    setShowSaveTemplateModal(false);
                    setTemplateName("");
                    setEditingTemplate(null);
                  }}
                  className="h-9 text-sm bg-red-600 hover:bg-red-700 text-white"
                >
                  Borrar
                </Button>
              )}
              <Button
                onClick={confirmSaveTemplate}
                className="h-9 text-sm bg-blue-600 hover:bg-blue-700 text-white"
              >
                {editingTemplate ? "Actualizar" : "Guardar"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Templates List Modal */}
      {showTemplatesModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setShowTemplatesModal(false)}>
          <div className="bg-white rounded-xl sm:rounded-2xl shadow-2xl w-full h-full sm:h-auto sm:max-w-4xl sm:max-h-[90vh] overflow-hidden flex flex-col sm:m-4" role="dialog" aria-labelledby="templates-modal-title" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between mb-3">
                <h3 id="templates-modal-title" className="text-lg font-medium text-gray-900">
                  Plantillas y Mensajes Repetitivos
                </h3>
                <button
                  onClick={() => setShowTemplatesModal(false)}
                  className="p-1 hover:bg-gray-100 rounded transition-colors"
                  title="Cerrar"
                >
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>
              
              {/* Tabs */}
              <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
                <button
                  onClick={() => setTemplatesTab("templates")}
                  className={cn(
                    "flex-1 px-4 py-2 text-sm rounded-md transition-colors",
                    templatesTab === "templates"
                      ? "bg-white text-gray-900 shadow-sm"
                      : "text-gray-600 hover:text-gray-900"
                  )}
                >
                  <BookTemplate className="w-4 h-4 inline mr-2" />
                  Plantillas
                </button>
                <button
                  onClick={() => setTemplatesTab("repeats")}
                  className={cn(
                    "flex-1 px-4 py-2 text-sm rounded-md transition-colors",
                    templatesTab === "repeats"
                      ? "bg-white text-gray-900 shadow-sm"
                      : "text-gray-600 hover:text-gray-900"
                  )}
                >
                  <Repeat className="w-4 h-4 inline mr-2" />
                  Repetitivos
                </button>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-5">
              {/* Templates Tab */}
              {templatesTab === "templates" && (
                <>
                {templates.length === 0 ? (
                <div className="text-center py-12">
                  <BookTemplate className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500 text-sm">
                    No hay plantillas guardadas
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {templates.map((template) => {
                    // Calculate scheduled time for today with current time
                    const now = new Date();
                    const scheduledTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
                    
                    return (
                    <div
                      key={template.id}
                      className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 hover:shadow-sm transition-all"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900 text-sm mb-1">
                            {template.name}
                          </h4>
                          <p className="text-xs text-gray-600 line-clamp-2 mb-1">
                            {template.message}
                          </p>
                          <p className="text-xs text-gray-500">
                            Se programaría hoy a las {scheduledTime}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100">
                        <button
                          onClick={() =>
                            handleEditTemplate(template)
                          }
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                          title="Editar plantilla"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          onClick={() =>
                            handleLoadTemplate(template)
                          }
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-purple-600 hover:bg-purple-50 rounded-md transition-colors"
                          title="Cargar mensaje"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Cargar</span>
                        </button>
                        <button
                          onClick={() =>
                            handleSendWithTemplate(template)
                          }
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-green-600 hover:bg-green-50 rounded-md transition-colors"
                          title="Usar plantilla"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Usar</span>
                        </button>
                      </div>
                    </div>
                  );
                  })}
                </div>
              )}
                </>
              )}
              
              {/* Repeat Messages Tab */}
              {templatesTab === "repeats" && (
                <>
                  {getGroupedRepeatMessages().length === 0 ? (
                    <div className="text-center py-12">
                      <Repeat className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-500 text-sm">
                        No hay mensajes repetitivos programados
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {getGroupedRepeatMessages().map((group) => {
                        const msg = group.firstMessage;
                        return (
                          <div
                            key={group.groupId}
                            className="border border-gray-200 rounded-lg p-4 hover:border-green-300 hover:shadow-sm transition-all"
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <h4 className="font-medium text-gray-900 text-sm">
                                    {msg.recipientName}
                                  </h4>
                                  {group.count > 1 && (
                                    <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">
                                      {group.count} contactos
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-gray-600 line-clamp-2 mb-2">
                                  {msg.message}
                                </p>
                                <div className="flex items-center gap-2 text-xs">
                                  <span className="flex items-center gap-1 text-green-600">
                                    <Repeat className="w-3 h-3" />
                                    {msg.repeatType === "daily" && `Cada ${msg.repeatDayValue} día(s)`}
                                    {msg.repeatType === "hourly" && `Cada ${msg.repeatHourValue} hora(s)`}
                                    {msg.repeatType === "weekday" && `Días: ${msg.repeatWeekdays?.map(d => ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"][d]).join(", ")}`}
                                    {msg.repeatType === "monthday" && `Día ${msg.repeatMonthDay} del mes`}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100">
                              <button
                                onClick={() => handleEditRepeatMessage(group.groupId)}
                                className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                title="Editar mensaje repetitivo"
                              >
                                <Edit className="w-3.5 h-3.5" />
                                <span>Editar</span>
                              </button>
                              <button
                                onClick={() => handleDeleteRepeatGroup(group.groupId)}
                                className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                title={group.count > 1 ? "Eliminar todos los mensajes del grupo" : "Eliminar mensaje"}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Borrar{group.count > 1 ? ` (${group.count})` : ""}</span>
                              </button>
                            </div>
                            {group.count > 1 && (
                              <div className="mt-3 pt-3 border-t border-gray-100">
                                <p className="text-xs text-amber-600 flex items-start gap-1">
                                  <span>⚠️</span>
                                  <span>Al borrar esta plantilla de repetición se eliminarán todos los {group.count} mensajes programados</span>
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Scheduled Messages Modal */}
      {showScheduledModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setShowScheduledModal(false)}>
          <div className="bg-white rounded-xl sm:rounded-2xl shadow-2xl w-full h-full sm:h-auto sm:max-w-5xl sm:max-h-[90vh] overflow-hidden flex flex-col sm:m-4" role="dialog" aria-labelledby="scheduled-modal-title" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between mb-3">
                <h3 id="scheduled-modal-title" className="text-lg font-medium text-gray-900">Mensajes programados</h3>
                <button
                  onClick={() => setShowScheduledModal(false)}
                  className="p-1 hover:bg-gray-100 rounded transition-colors"
                  title="Cerrar"
                >
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>
              
              {/* Search and Filters */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    type="text"
                    value={scheduledSearchQuery}
                    onChange={(e) => setScheduledSearchQuery(e.target.value)}
                    placeholder="Buscar por nombre o teléfono..."
                    className="pl-9 h-9 text-sm border-gray-200 focus:border-blue-500 focus:ring-blue-500/20"
                  />
                </div>
                
                <div className="flex gap-2">
                  <button
                    onClick={() => setScheduledFilter("all")}
                    className={scheduledFilter === "all" ? "flex-1 px-3 py-1.5 text-xs rounded-md transition-colors bg-blue-600 text-white" : "flex-1 px-3 py-1.5 text-xs rounded-md transition-colors bg-gray-100 text-gray-700 hover:bg-gray-200"}
                  >
                    Todos
                  </button>
                  <button
                    onClick={() => setScheduledFilter("24hrs")}
                    className={scheduledFilter === "24hrs" ? "flex-1 px-3 py-1.5 text-xs rounded-md transition-colors bg-blue-600 text-white" : "flex-1 px-3 py-1.5 text-xs rounded-md transition-colors bg-gray-100 text-gray-700 hover:bg-gray-200"}
                  >
                    Próximas 24hrs
                  </button>
                  <button
                    onClick={() => setScheduledFilter("week")}
                    className={scheduledFilter === "week" ? "flex-1 px-3 py-1.5 text-xs rounded-md transition-colors bg-blue-600 text-white" : "flex-1 px-3 py-1.5 text-xs rounded-md transition-colors bg-gray-100 text-gray-700 hover:bg-gray-200"}
                  >
                    Esta semana
                  </button>
                  <button
                    onClick={() => setScheduledFilter("month")}
                    className={scheduledFilter === "month" ? "flex-1 px-3 py-1.5 text-xs rounded-md transition-colors bg-blue-600 text-white" : "flex-1 px-3 py-1.5 text-xs rounded-md transition-colors bg-gray-100 text-gray-700 hover:bg-gray-200"}
                  >
                    Este mes
                  </button>
                </div>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-5">
              {getFilteredScheduledMessages().length === 0 ? (
                <div className="text-center py-12">
                  <Clock className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500 text-sm">No hay mensajes programados</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {getFilteredScheduledMessages().map((msg) => (
                    <div
                      key={msg.id}
                      className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 hover:shadow-sm transition-all"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900 text-sm mb-1">
                            {msg.recipientName}
                          </h4>
                          <p className="text-xs text-gray-600 mb-1">
                            <Phone className="w-3 h-3 inline mr-1" />
                            {msg.whatsappNumber}
                          </p>
                          <p className="text-xs text-gray-600 line-clamp-2 mb-2">
                            {msg.message}
                          </p>
                          <div className="flex items-center gap-3 text-xs text-gray-500">
                            {msg.isRepeat ? (
                              <>
                                <span className="flex items-center gap-1 text-green-600">
                                  <Repeat className="w-3 h-3" />
                                  {msg.repeatType === "daily" && `Cada ${msg.repeatDayValue} día(s)`}
                                  {msg.repeatType === "hourly" && `Cada ${msg.repeatHourValue} hora(s)`}
                                  {msg.repeatType === "weekday" && `Días: ${msg.repeatWeekdays?.map(d => ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"][d]).join(", ")}`}
                                  {msg.repeatType === "monthday" && `Día ${msg.repeatMonthDay} del mes`}
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="flex items-center gap-1">
                                  <CalendarIcon className="w-3 h-3" />
                                  {msg.scheduledDate && format(msg.scheduledDate, "dd/MM/yyyy")}
                                </span>
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {msg.scheduledTime}
                                </span>
                              </>
                            )}
                            {msg.attachedFiles.length > 0 && (
                              <span className="flex items-center gap-1">
                                <FileText className="w-3 h-3" />
                                {msg.attachedFiles.length} archivo(s)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100">
                        <button
                          onClick={() => handleViewMessage(msg)}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                          title="Ver mensaje"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Ver</span>
                        </button>
                        <button
                          onClick={() => handleEditScheduledMessage(msg)}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-green-600 hover:bg-green-50 rounded-md transition-colors"
                          title="Editar mensaje"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          onClick={() => handleDeleteScheduledMessage(msg.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-md transition-colors ml-auto"
                          title="Borrar mensaje"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Borrar</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* View Message Details Modal */}
      {viewingMessage && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60]" onClick={() => setViewingMessage(null)}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg m-4" role="dialog" aria-labelledby="view-message-title" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 id="view-message-title" className="text-lg font-medium text-gray-900">Detalles del mensaje</h3>
              <button
                onClick={() => setViewingMessage(null)}
                className="p-1 hover:bg-gray-100 rounded transition-colors"
                title="Cerrar"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <Label className="text-xs text-gray-600 mb-1 block">Destinatario</Label>
                <p className="text-sm text-gray-900 font-medium">{viewingMessage.recipientName}</p>
              </div>
              
              <div>
                <Label className="text-xs text-gray-600 mb-1 block">Número de WhatsApp</Label>
                <p className="text-sm text-gray-900">{viewingMessage.whatsappNumber}</p>
              </div>
              
              <div>
                <Label className="text-xs text-gray-600 mb-1 block">
                  {viewingMessage.isRepeat ? "Configuración de repetición" : "Fecha programada"}
                </Label>
                <p className="text-sm text-gray-900">
                  {viewingMessage.isRepeat ? (
                    <span className="flex items-center gap-2">
                      <Repeat className="w-4 h-4 text-green-600" />
                      {viewingMessage.repeatType === "daily" && `Cada ${viewingMessage.repeatDayValue} día(s)`}
                      {viewingMessage.repeatType === "hourly" && `Cada ${viewingMessage.repeatHourValue} hora(s)`}
                      {viewingMessage.repeatType === "weekday" && `Días: ${viewingMessage.repeatWeekdays?.map(d => ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"][d]).join(", ")}`}
                      {viewingMessage.repeatType === "monthday" && `Día ${viewingMessage.repeatMonthDay} de cada mes`}
                    </span>
                  ) : (
                    viewingMessage.scheduledDate && `${format(viewingMessage.scheduledDate, "dd/MM/yyyy")} a las ${viewingMessage.scheduledTime}`
                  )}
                </p>
              </div>
              
              <div>
                <Label className="text-xs text-gray-600 mb-1 block">Mensaje</Label>
                <p className="text-sm text-gray-900 bg-gray-50 p-3 rounded-lg whitespace-pre-wrap">
                  {viewingMessage.message}
                </p>
              </div>
              
              {viewingMessage.attachedFiles.length > 0 && (
                <div>
                  <Label className="text-xs text-gray-600 mb-2 block">Archivos adjuntos</Label>
                  <div className="space-y-2">
                    {viewingMessage.attachedFiles.map((file, index) => (
                      <div
                        key={index}
                        className="flex items-center gap-2 bg-gray-50 p-2 rounded-lg"
                      >
                        <FileText className="w-4 h-4 text-gray-500" />
                        <div className="flex-1">
                          <p className="text-xs font-medium text-gray-700">{file.name}</p>
                          <p className="text-xs text-gray-500">
                            {(file.size / 1024).toFixed(2)} KB
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              <div>
                <Label className="text-xs text-gray-600 mb-1 block">Guardar como contacto</Label>
                <p className="text-sm text-gray-900">
                  {viewingMessage.saveAsContact ? "Sí" : "No"}
                </p>
              </div>
            </div>
            <div className="px-5 py-4 border-t border-gray-200 flex items-center justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setViewingMessage(null)}
                className="h-9 text-sm"
              >
                Cerrar
              </Button>
              <Button
                onClick={() => {
                  handleEditScheduledMessage(viewingMessage);
                  setViewingMessage(null);
                }}
                className="h-9 text-sm bg-blue-600 hover:bg-blue-700 text-white"
              >
                Editar
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Groups Modal */}
      {showGroupsModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => { setShowGroupsModal(false); handleCancelGroupEdit(); }}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col m-4" role="dialog" aria-labelledby="groups-modal-title" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between mb-3">
                <h3 id="groups-modal-title" className="text-lg font-medium text-gray-900">Gestionar grupos</h3>
                <button
                  onClick={() => {
                    setShowGroupsModal(false);
                    handleCancelGroupEdit();
                  }}
                  className="p-1 hover:bg-gray-100 rounded transition-colors"
                  title="Cerrar"
                >
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  type="text"
                  value={groupsSearchQuery}
                  onChange={(e) => setGroupsSearchQuery(e.target.value)}
                  placeholder="Buscar grupos..."
                  className="pl-9 h-9 text-sm border-gray-200 focus:border-blue-500 focus:ring-blue-500/20"
                />
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-5">
              <div className="space-y-4">
                {/* Create Group Section */}
                <div className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-medium text-gray-900 text-sm">
                      {editingGroup ? "Editar grupo" : "Crear nuevo grupo"}
                    </h4>
                    
                    {/* Switch for group type */}
                    <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1">
                      <button
                        onClick={() => setGroupModalType("multiple")}
                        className={`px-3 py-1 text-xs rounded-md transition-colors ${
                          groupModalType === "multiple"
                            ? "bg-white text-blue-600 shadow-sm"
                            : "text-gray-600 hover:text-gray-900"
                        }`}
                      >
                        Múltiples contactos
                      </button>
                      <button
                        onClick={() => setGroupModalType("groupId")}
                        className={`px-3 py-1 text-xs rounded-md transition-colors ${
                          groupModalType === "groupId"
                            ? "bg-white text-blue-600 shadow-sm"
                            : "text-gray-600 hover:text-gray-900"
                        }`}
                      >
                        ID de grupo
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Input
                      type="text"
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      placeholder="Nombre del grupo"
                      className="h-9 text-sm border-gray-200 focus:border-blue-500 focus:ring-blue-500/20"
                    />

                    {/* Multiple Contacts Form */}
                    {groupModalType === "multiple" && (
                      <div className="space-y-1">
                        {groupPhones.map((phone, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <Input
                              type="tel"
                              value={phone}
                              onChange={(e) => handlePhoneChange(index, e.target.value)}
                              placeholder="Número de teléfono (10 dígitos)"
                              maxLength={10}
                              className="h-9 text-sm border-gray-200 focus:border-blue-500 focus:ring-blue-500/20"
                            />
                            {groupPhones.length > 1 && (
                              <button
                                onClick={() => handleRemovePhoneField(index)}
                                className="p-1.5 hover:bg-gray-200 rounded transition-colors"
                                title="Eliminar número"
                              >
                                <X className="w-4 h-4 text-gray-500" />
                              </button>
                            )}
                          </div>
                        ))}
                        <button
                          onClick={handleAddPhoneField}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-blue-600 hover:bg-blue-50 rounded-md transition-colors w-full justify-center"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Agregar número</span>
                        </button>
                      </div>
                    )}

                    {/* Group ID Form */}
                    {groupModalType === "groupId" && (
                      <div>
                        <Input
                          type="text"
                          value={groupChatId}
                          onChange={(e) => setGroupChatId(e.target.value)}
                          placeholder="xxxxxxxxxx-xxxxxxxxxx@g.us"
                          className="h-9 text-sm border-gray-200 focus:border-blue-500 focus:ring-blue-500/20"
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          Formato: xxxxxxxxxx-xxxxxxxxxx@g.us o xxxxxxxxxxxxxxxxx@g.us
                        </p>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 pt-2">
                      {editingGroup ? (
                        <>
                          <Button
                            onClick={handleCancelGroupEdit}
                            variant="outline"
                            className="h-9 text-sm flex-1"
                          >
                            Cancelar
                          </Button>
                          <Button
                            onClick={handleUpdateGroup}
                            className="h-9 text-sm bg-blue-600 hover:bg-blue-700 text-white flex-1"
                          >
                            Actualizar
                          </Button>
                        </>
                      ) : (
                        <Button
                          onClick={groupModalType === "multiple" ? handleSaveMultipleContacts : handleSaveGroupId}
                          className="h-9 text-sm bg-blue-600 hover:bg-blue-700 text-white w-full"
                        >
                          Guardar grupo
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Saved Groups Section */}
                <div className="border border-gray-200 rounded-lg p-4">
                  <h4 className="font-medium text-gray-900 text-sm mb-3">
                    Grupos guardados ({savedGroups.length})
                  </h4>
                  
                  <div className="space-y-2">
                    {getFilteredGroups().length === 0 ? (
                      <div className="text-center py-12">
                        <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                        <p className="text-gray-500 text-sm">
                          {groupsSearchQuery.trim() ? "No se encontraron grupos" : "No hay grupos guardados"}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {getFilteredGroups().map((group) => (
                          <div
                            key={group.id}
                            className="border border-gray-200 rounded-lg p-3 hover:border-blue-300 hover:shadow-sm transition-all"
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex-1">
                                <h5 className="font-medium text-gray-900 text-sm mb-1">
                                  {group.name}
                                </h5>
                                <p className="text-xs text-gray-600">
                                  {group.type === "multiple"
                                    ? `${group.phones?.length} contactos`
                                    : `Grupo WhatsApp: ${group.groupId}`}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
                              <button
                                onClick={() => handleSelectGroup(group)}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                title="Seleccionar grupo"
                              >
                                <Users className="w-3.5 h-3.5" />
                                <span>Seleccionar</span>
                              </button>
                              <button
                                onClick={() => handleEditGroup(group)}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-green-600 hover:bg-green-50 rounded-md transition-colors"
                                title="Editar grupo"
                              >
                                <Edit className="w-3.5 h-3.5" />
                                <span>Editar</span>
                              </button>
                              <button
                                onClick={() => handleDeleteGroup(group.id)}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-md transition-colors ml-auto"
                                title="Borrar grupo"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Borrar</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}