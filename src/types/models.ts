import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'customer' | 'technician' | 'admin';

export interface BaseAuditFields {
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  createdBy?: string;
  updatedBy?: string;
}

/** Collection: users/{uid} */
export interface UserAccount extends BaseAuditFields {
  id?: string;
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  preferredLanguage?: string;
  specialization?: string;
  assignedZone?: string;
}

/** Collection: staffInvites/{emailNormalized} */
export interface StaffInvite extends BaseAuditFields {
  id?: string;
  email: string;
  displayName: string;
  phone?: string;
  role: 'technician' | 'admin';
  specialization?: string;
  assignedZone?: string;
  isActive: boolean;
}

/** Collection: customerProfiles/{uid} */
export interface CustomerProfile extends BaseAuditFields {
  id?: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  alternatePhone?: string;
  companyName?: string;
  gstin?: string;
  customerCode?: string;
  accountStatus: 'active' | 'suspended' | 'pending';
}

/** Collection: addresses/{addressId} */
export interface Address extends BaseAuditFields {
  id?: string;
  customerId: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

/** Collection: serviceAreas/{areaId} */
export interface ServiceArea extends BaseAuditFields {
  id?: string;
  pincode: string;
  areaName: string;
  city: string;
  state: string;
  fiberAvailable: boolean;
  cctvAvailable: boolean;
  estimatedInstallDays: number;
  isActive: boolean;
}

/** Collection: internetPlans/{planId} */
export interface InternetPlan extends BaseAuditFields {
  id?: string;
  name: string;
  code: string;
  speedMbps: number;
  uploadSpeedMbps?: number;
  monthlyPriceInr: number;
  installationFeeInr: number;
  fupLimitGb?: number;
  postFupSpeedMbps?: number;
  fupSummary: string;
  billingCycleDays: number;
  category: 'home' | 'business' | 'enterprise';
  isAvailable: boolean;
  isFeatured?: boolean;
  highlights?: string[];
}

/** Collection: subscriptions/{subscriptionId} */
export interface Subscription extends BaseAuditFields {
  id?: string;
  customerId: string;
  customerName?: string;
  planId: string;
  planName: string;
  speedMbps?: number;
  monthlyPriceInr: number;
  installationAddress?: string;
  pppoeUsername?: string;
  ontSerialNumber?: string;
  status: 'pending_activation' | 'active' | 'suspended' | 'expired' | 'cancelled';
  activationDate?: string;
  renewalDate?: string;
  amountDueInr: number;
}

/** Collection: connectionRequests/{requestId} */
export interface ConnectionRequest extends BaseAuditFields {
  id?: string;
  requestNumber?: string;
  customerId?: string;
  applicantName: string;
  phone: string;
  email?: string;
  planId?: string;
  planName?: string;
  addressText: string;
  pincode: string;
  premisesType: 'home' | 'apartment' | 'office' | 'commercial';
  notes?: string;
  status: 'new' | 'feasibility_check' | 'approved' | 'scheduled' | 'activated' | 'rejected';
  assignedTechnicianId?: string;
}

/** Collection: cctvRequests/{requestId} */
export interface CctvRequest extends BaseAuditFields {
  id?: string;
  requestNumber?: string;
  customerId?: string;
  applicantName: string;
  phone: string;
  email?: string;
  serviceType: 'site_survey' | 'new_installation' | 'repair' | 'amc';
  cameraCount: number;
  propertyType: 'home' | 'shop' | 'office' | 'warehouse' | 'apartment';
  addressText: string;
  pincode: string;
  preferredDate?: string;
  requirements?: string;
  status: 'new' | 'survey_scheduled' | 'quoted' | 'approved' | 'in_progress' | 'completed' | 'cancelled';
  assignedTechnicianId?: string;
  estimatedQuoteInr?: number;
}

/** Collection: tickets/{ticketId} */
export interface Ticket extends BaseAuditFields {
  id?: string;
  ticketNumber: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  category:
    | 'internet_down'
    | 'slow_speed'
    | 'cctv_no_signal'
    | 'dvr_nvr_issue'
    | 'billing'
    | 'shifting'
    | 'other';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  subject: string;
  description: string;
  serviceAddress: string;
  attachmentUrls?: string[];
  status: 'open' | 'assigned' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed';
  assignedTechnicianId?: string;
  assignedTechnicianName?: string;
}

/** Collection: ticketMessages/{messageId} */
export interface TicketMessage extends BaseAuditFields {
  id?: string;
  ticketId: string;
  customerId: string;
  assignedTechnicianId?: string;
  senderId: string;
  senderName: string;
  senderRole: 'customer' | 'technician' | 'admin' | 'system';
  message: string;
  attachmentUrl?: string;
  isStatusEvent: boolean;
}

/** Collection: appointments/{appointmentId} */
export interface Appointment extends BaseAuditFields {
  id?: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  serviceAddress: string;
  purpose: 'internet_install' | 'cctv_survey' | 'cctv_install' | 'support_visit';
  relatedRequestId?: string;
  technicianId?: string;
  technicianName?: string;
  scheduledDate: string;
  timeSlot: string;
  status: 'scheduled' | 'confirmed' | 'rescheduled' | 'completed' | 'cancelled';
  notes?: string;
}

export type TechnicianJobStatus =
  | 'Assigned'
  | 'Accepted'
  | 'On the Way'
  | 'Work Started'
  | 'Waiting for Material'
  | 'Completed'
  | 'Cancelled';

export interface MaterialUsedItem {
  name: string;
  quantity: number;
  unit: string;
}

/** Collection: technicianJobs/{jobId} */
export interface TechnicianJob extends BaseAuditFields {
  id?: string;
  jobNumber: string;
  jobType: 'internet_install' | 'cctv_survey' | 'cctv_install' | 'cctv_repair' | 'ticket_visit';
  sourceRefId?: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceAddress: string;
  technicianId: string;
  technicianName: string;
  scheduledDate?: string;
  status: TechnicianJobStatus;
  workNotes?: string;
  materialsUsed?: MaterialUsedItem[];
  deviceSerialNumbers?: string[];
  installationDetails?: string;
  beforePhotoUrls?: string[];
  afterPhotoUrls?: string[];
  customerConfirmed: boolean;
  customerConfirmationNote?: string;
  confirmedAt?: string;
}

/** Collection: productCategories/{categoryId} */
export interface ProductCategory extends BaseAuditFields {
  id?: string;
  name: string;
  slug: string;
  description?: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ProductSpec {
  label: string;
  value: string;
}

/** Collection: products/{productId} */
export interface Product extends BaseAuditFields {
  id?: string;
  sku: string;
  name: string;
  categoryId: string;
  categoryName: string;
  brand: string;
  shortDescription?: string;
  description?: string;
  priceInr: number;
  mrpInr?: number;
  gstPercent: number;
  stockQty: number;
  lowStockThreshold: number;
  unit?: string;
  imageUrl?: string;
  visualType?: string;
  warrantyMonths?: number;
  specs?: ProductSpec[];
  status: 'active' | 'draft' | 'out_of_stock' | 'discontinued';
  isFeatured?: boolean;
}

/** Collection: inventoryTransactions/{txId} */
export interface InventoryTransaction extends BaseAuditFields {
  id?: string;
  productId: string;
  productName: string;
  sku?: string;
  changeQty: number;
  previousQty: number;
  newQty: number;
  reason: 'initial_stock' | 'purchase_restock' | 'order_fulfilment' | 'technician_job' | 'adjustment' | 'return';
  referenceId?: string;
  notes?: string;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  brand: string;
  priceInr: number;
  gstPercent: number;
  quantity: number;
  imageUrl?: string;
  visualType?: string;
}

/** Collection: carts/{customerId} */
export interface Cart extends BaseAuditFields {
  id?: string;
  customerId: string;
  items: CartItem[];
}

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPriceInr: number;
  gstPercent: number;
  lineTotalInr: number;
}

/** Collection: orders/{orderId} */
export interface Order extends BaseAuditFields {
  id?: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  fulfilmentType: 'delivery' | 'store_pickup';
  shippingAddress?: string;
  items: OrderItem[];
  subtotalInr: number;
  gstTotalInr: number;
  deliveryFeeInr?: number;
  totalInr: number;
  paymentStatus: 'unpaid' | 'verification_pending' | 'paid' | 'refunded';
  fulfilmentStatus:
    | 'placed'
    | 'confirmed'
    | 'packed'
    | 'dispatched'
    | 'ready_for_pickup'
    | 'delivered'
    | 'cancelled';
  invoiceId?: string;
  notes?: string;
}

export interface InvoiceLineItem {
  description: string;
  hsnSac?: string;
  quantity: number;
  unitPriceInr: number;
  gstPercent: number;
  gstAmountInr: number;
  totalInr: number;
}

/** Collection: invoices/{invoiceId} */
export interface Invoice extends BaseAuditFields {
  id?: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  customerGstin?: string;
  billingAddress?: string;
  sourceType: 'order' | 'subscription' | 'cctv_service' | 'manual';
  sourceId?: string;
  lineItems: InvoiceLineItem[];
  subtotalInr: number;
  gstTotalInr: number;
  totalInr: number;
  amountPaidInr: number;
  balanceDueInr: number;
  status: 'unpaid' | 'partial' | 'verification_pending' | 'paid' | 'void';
  issueDate: string;
  dueDate?: string;
  notes?: string;
}

/** Collection: payments/{paymentId} */
export interface Payment extends BaseAuditFields {
  id?: string;
  paymentNumber: string;
  customerId: string;
  customerName: string;
  invoiceId: string;
  invoiceNumber?: string;
  orderId?: string;
  amountInr: number;
  method: 'manual_upi' | 'bank_transfer' | 'cash' | 'gateway_future';
  upiReference?: string;
  receiptUrl?: string;
  payerNotes?: string;
  status: 'pending_verification' | 'verified' | 'rejected';
  verifiedBy?: string;
  verifiedAt?: string;
  rejectionReason?: string;
}

/** Collection: notifications/{notificationId} */
export interface AppNotification extends BaseAuditFields {
  id?: string;
  userId: string;
  title: string;
  body: string;
  category: 'order' | 'ticket' | 'job' | 'billing' | 'service' | 'system';
  linkPath?: string;
  isRead: boolean;
}

/** Collection: settings/{settingId} */
export interface CompanySettings extends BaseAuditFields {
  id?: string;
  companyName: string;
  domain?: string;
  gstNumber?: string;
  address?: string;
  supportPhone?: string;
  salesPhone?: string;
  supportEmail?: string;
  upiId?: string;
  upiPayeeName?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  bankBranch?: string;
  invoiceTerms?: string;
  deliveryFeeInr?: number;
  freeDeliveryAboveInr?: number;
  paymentGatewayMode?: string;
  fcmEnabled?: boolean;
}

/** Collection: auditLogs/{logId} */
export interface AuditLog extends BaseAuditFields {
  id?: string;
  actorId: string;
  actorEmail?: string;
  actorRole: 'admin' | 'technician' | 'system';
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
}
