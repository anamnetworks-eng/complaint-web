import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  increment,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth';
import { getAuth } from 'firebase/auth';
import {
  db,
  storage,
  getSecondaryAuthApp,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { generateDocNumber, todayInputDateIST } from '../lib/formatters';
import {
  SEED_BILLING_SETTINGS,
  SEED_CATEGORIES,
  SEED_INTERNET_PLANS,
  SEED_PRODUCTS,
  SEED_PUBLIC_SETTINGS,
  SEED_SERVICE_AREAS,
} from '../data/seedData';
import type {
  Address,
  AppNotification,
  Appointment,
  AuditLog,
  CartItem,
  CctvRequest,
  CompanySettings,
  ConnectionRequest,
  CustomerProfile,
  InternetPlan,
  InventoryTransaction,
  Invoice,
  InvoiceLineItem,
  Order,
  OrderItem,
  Payment,
  Product,
  ProductCategory,
  ServiceArea,
  Subscription,
  TechnicianJob,
  TechnicianJobStatus,
  Ticket,
  TicketMessage,
  UserAccount,
  StaffInvite,
} from '../types/models';

export async function uploadPortalFile(path: string, file: File): Promise<string> {
  const maxBytes = 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('File must be 5 MB or smaller.');
  }
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (!allowed.includes(file.type)) {
    throw new Error('Only JPG, PNG, WebP images or PDF receipts are allowed.');
  }
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file);
  return await getDownloadURL(storageRef);
}

export async function createAuditLog(entry: Omit<AuditLog, 'id' | 'createdAt' | 'updatedAt'>) {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      ...entry,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Audit logging should not block main flow if caller lacks audit write permission
  }
}

export async function createNotification(entry: Omit<AppNotification, 'id' | 'createdAt' | 'updatedAt'>) {
  try {
    await addDoc(collection(db, 'notifications'), {
      ...entry,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking notification
  }
}

// ---------------- PUBLIC CATALOG READS (WITH SEED FALLBACK) ----------------

export async function fetchServiceAreas(): Promise<{ items: ServiceArea[]; fromFirestore: boolean }> {
  try {
    const snap = await getDocs(query(collection(db, 'serviceAreas'), limit(100)));
    if (!snap.empty) {
      return {
        items: snap.docs.map((d) => ({ id: d.id, ...(d.data() as ServiceArea) })),
        fromFirestore: true,
      };
    }
    return { items: SEED_SERVICE_AREAS as ServiceArea[], fromFirestore: false };
  } catch {
    return { items: SEED_SERVICE_AREAS as ServiceArea[], fromFirestore: false };
  }
}

export async function fetchInternetPlans(): Promise<{ items: InternetPlan[]; fromFirestore: boolean }> {
  try {
    const snap = await getDocs(query(collection(db, 'internetPlans'), limit(50)));
    if (!snap.empty) {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as InternetPlan) }))
        .sort((a, b) => a.monthlyPriceInr - b.monthlyPriceInr);
      return { items, fromFirestore: true };
    }
    return { items: SEED_INTERNET_PLANS as InternetPlan[], fromFirestore: false };
  } catch {
    return { items: SEED_INTERNET_PLANS as InternetPlan[], fromFirestore: false };
  }
}

export async function fetchProductCategories(): Promise<{ items: ProductCategory[]; fromFirestore: boolean }> {
  try {
    const snap = await getDocs(query(collection(db, 'productCategories'), limit(40)));
    if (!snap.empty) {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as ProductCategory) }))
        .sort((a, b) => a.displayOrder - b.displayOrder);
      return { items, fromFirestore: true };
    }
    return { items: SEED_CATEGORIES as ProductCategory[], fromFirestore: false };
  } catch {
    return { items: SEED_CATEGORIES as ProductCategory[], fromFirestore: false };
  }
}

export async function fetchProducts(): Promise<{ items: Product[]; fromFirestore: boolean }> {
  try {
    const snap = await getDocs(query(collection(db, 'products'), limit(120)));
    if (!snap.empty) {
      return {
        items: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Product) })),
        fromFirestore: true,
      };
    }
    return { items: SEED_PRODUCTS as Product[], fromFirestore: false };
  } catch {
    return { items: SEED_PRODUCTS as Product[], fromFirestore: false };
  }
}

export async function fetchProductById(productId: string): Promise<Product | null> {
  try {
    const snap = await getDoc(doc(db, 'products', productId));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Product) };
    }
  } catch {
    // fallback below
  }
  return (SEED_PRODUCTS.find((p) => p.id === productId) as Product | undefined) ?? null;
}

export async function fetchPublicSettings(): Promise<CompanySettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'company_public'));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as CompanySettings) };
    }
  } catch {
    // fallback
  }
  return SEED_PUBLIC_SETTINGS as CompanySettings;
}

export async function fetchBillingSettings(): Promise<CompanySettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'company_billing'));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as CompanySettings) };
    }
  } catch {
    // fallback
  }
  return SEED_BILLING_SETTINGS as CompanySettings;
}

export async function seedInitialCatalog(adminUid: string, adminEmail: string): Promise<void> {
  const batch = writeBatch(db);

  for (const cat of SEED_CATEGORIES) {
    const { id, ...rest } = cat;
    batch.set(doc(db, 'productCategories', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const prod of SEED_PRODUCTS) {
    const { id, ...rest } = prod;
    batch.set(doc(db, 'products', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: adminUid,
      updatedBy: adminUid,
    });
  }

  for (const plan of SEED_INTERNET_PLANS) {
    const { id, ...rest } = plan;
    batch.set(doc(db, 'internetPlans', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: adminUid,
      updatedBy: adminUid,
    });
  }

  for (const area of SEED_SERVICE_AREAS) {
    const { id, ...rest } = area;
    batch.set(doc(db, 'serviceAreas', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: adminUid,
      updatedBy: adminUid,
    });
  }

  const { id: _pubId, ...pubRest } = SEED_PUBLIC_SETTINGS;
  batch.set(doc(db, 'settings', 'company_public'), {
    ...pubRest,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: adminUid,
  });

  const { id: _billId, ...billRest } = SEED_BILLING_SETTINGS;
  batch.set(doc(db, 'settings', 'company_billing'), {
    ...billRest,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: adminUid,
  });

  try {
    await batch.commit();
    await createAuditLog({
      actorId: adminUid,
      actorEmail: adminEmail,
      actorRole: 'admin',
      action: 'SEED_CATALOG',
      entityType: 'system',
      summary: 'Initialized Anam Networks catalog, broadband plans, service areas, and company settings.',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed_catalog_batch');
  }
}

// ---------------- CUSTOMER PORTAL WORKFLOWS ----------------

export async function updateCustomerProfile(
  uid: string,
  data: Pick<CustomerProfile, 'fullName' | 'phone' | 'alternatePhone' | 'companyName' | 'gstin'>
) {
  const refDoc = doc(db, 'customerProfiles', uid);
  try {
    const existing = await getDoc(refDoc);
    if (existing.exists()) {
      await updateDoc(refDoc, {
        ...data,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
    } else {
      await setDoc(refDoc, {
        userId: uid,
        email: '',
        accountStatus: 'active',
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: uid,
        updatedBy: uid,
      });
    }
    await updateDoc(doc(db, 'users', uid), {
      displayName: data.fullName,
      phone: data.phone,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `customerProfiles/${uid}`);
  }
}

export async function listCustomerAddresses(uid: string): Promise<Address[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'addresses'), where('customerId', '==', uid), limit(30))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Address) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'addresses');
  }
}

export async function saveAddress(uid: string, addr: Omit<Address, 'id' | 'customerId' | 'createdAt' | 'updatedAt'>, existingId?: string) {
  try {
    if (existingId) {
      await updateDoc(doc(db, 'addresses', existingId), {
        ...addr,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
      return existingId;
    }
    const created = await addDoc(collection(db, 'addresses'), {
      ...addr,
      customerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: uid,
      updatedBy: uid,
    });
    return created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'addresses');
  }
}

export async function removeAddress(addressId: string) {
  try {
    await deleteDoc(doc(db, 'addresses', addressId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `addresses/${addressId}`);
  }
}

export async function createConnectionRequest(
  uid: string,
  payload: {
    applicantName: string;
    phone: string;
    email?: string;
    planId?: string;
    planName?: string;
    addressText: string;
    pincode: string;
    premisesType: 'home' | 'apartment' | 'office' | 'commercial';
    notes?: string;
  }
): Promise<string> {
  const requestNumber = generateDocNumber('ANM-CON');
  try {
    const docRef = await addDoc(collection(db, 'connectionRequests'), {
      requestNumber,
      customerId: uid,
      ...payload,
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: uid,
      updatedBy: uid,
    });
    await createNotification({
      userId: uid,
      title: `Connection Request ${requestNumber} Submitted`,
      body: `We received your fiber request for PIN ${payload.pincode}. Our team will confirm feasibility shortly.`,
      category: 'service',
      linkPath: '/customer/connections',
      isRead: false,
      createdBy: uid,
    });
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'connectionRequests');
  }
}

export async function createCctvRequest(
  uid: string,
  payload: {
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
  }
): Promise<string> {
  const requestNumber = generateDocNumber('ANM-CCTV');
  try {
    const docRef = await addDoc(collection(db, 'cctvRequests'), {
      requestNumber,
      customerId: uid,
      ...payload,
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: uid,
      updatedBy: uid,
    });
    await createNotification({
      userId: uid,
      title: `CCTV Request ${requestNumber} Logged`,
      body: `Your ${payload.serviceType.replace('_', ' ')} request for ${payload.cameraCount} cameras is queued for scheduling.`,
      category: 'service',
      linkPath: '/customer/cctv-requests',
      isRead: false,
      createdBy: uid,
    });
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'cctvRequests');
  }
}

export async function createSupportTicket(
  uid: string,
  payload: {
    customerName: string;
    customerPhone?: string;
    category: Ticket['category'];
    priority: Ticket['priority'];
    subject: string;
    description: string;
    serviceAddress: string;
    files?: File[];
  }
): Promise<string> {
  const ticketNumber = generateDocNumber('ANM-TKT');
  const ticketRef = doc(collection(db, 'tickets'));
  const attachmentUrls: string[] = [];

  if (payload.files && payload.files.length > 0) {
    for (const file of payload.files.slice(0, 4)) {
      const url = await uploadPortalFile(`tickets/${uid}/${ticketRef.id}/${Date.now()}_${file.name}`, file);
      attachmentUrls.push(url);
    }
  }

  try {
    await setDoc(ticketRef, {
      ticketNumber,
      customerId: uid,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone || '',
      category: payload.category,
      priority: payload.priority,
      subject: payload.subject,
      description: payload.description,
      serviceAddress: payload.serviceAddress,
      attachmentUrls,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: uid,
      updatedBy: uid,
    });

    await addDoc(collection(db, 'ticketMessages'), {
      ticketId: ticketRef.id,
      customerId: uid,
      senderId: uid,
      senderName: payload.customerName,
      senderRole: 'customer',
      message: payload.description,
      isStatusEvent: false,
      ...(attachmentUrls[0] ? { attachmentUrl: attachmentUrls[0] } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return ticketRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'tickets');
  }
}

export async function addTicketMessage(params: {
  ticket: Ticket;
  senderId: string;
  senderName: string;
  senderRole: 'customer' | 'technician' | 'admin';
  message: string;
  isStatusEvent?: boolean;
}) {
  try {
    await addDoc(collection(db, 'ticketMessages'), {
      ticketId: params.ticket.id!,
      customerId: params.ticket.customerId,
      ...(params.ticket.assignedTechnicianId
        ? { assignedTechnicianId: params.ticket.assignedTechnicianId }
        : {}),
      senderId: params.senderId,
      senderName: params.senderName,
      senderRole: params.senderRole,
      message: params.message.trim(),
      isStatusEvent: Boolean(params.isStatusEvent),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'ticketMessages');
  }
}

export async function placeCustomerOrder(params: {
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  fulfilmentType: 'delivery' | 'store_pickup';
  shippingAddress?: string;
  cartItems: CartItem[];
  deliveryFeeInr: number;
  notes?: string;
}): Promise<{ orderId: string; orderNumber: string; invoiceId: string; invoiceNumber: string }> {
  const orderNumber = generateDocNumber('ANM-ORD');
  const invoiceNumber = generateDocNumber('ANM-INV');
  const orderRef = doc(collection(db, 'orders'));
  const invoiceRef = doc(collection(db, 'invoices'));

  const orderItems: OrderItem[] = params.cartItems.map((c) => {
    const base = c.priceInr * c.quantity;
    const gst = Math.round((base * c.gstPercent) / 100);
    return {
      productId: c.productId,
      sku: c.sku,
      name: c.name,
      quantity: c.quantity,
      unitPriceInr: c.priceInr,
      gstPercent: c.gstPercent,
      lineTotalInr: base + gst,
    };
  });

  const subtotalInr = params.cartItems.reduce((acc, c) => acc + c.priceInr * c.quantity, 0);
  const gstTotalInr = params.cartItems.reduce(
    (acc, c) => acc + Math.round((c.priceInr * c.quantity * c.gstPercent) / 100),
    0
  );
  const effectiveDelivery = params.fulfilmentType === 'store_pickup' ? 0 : params.deliveryFeeInr;
  const totalInr = subtotalInr + gstTotalInr + effectiveDelivery;

  const invoiceLines: InvoiceLineItem[] = params.cartItems.map((c) => {
    const base = c.priceInr * c.quantity;
    const gstAmount = Math.round((base * c.gstPercent) / 100);
    return {
      description: `${c.name} (${c.sku})`,
      hsnSac: '8525',
      quantity: c.quantity,
      unitPriceInr: c.priceInr,
      gstPercent: c.gstPercent,
      gstAmountInr: gstAmount,
      totalInr: base + gstAmount,
    };
  });

  if (effectiveDelivery > 0) {
    invoiceLines.push({
      description: 'Local Logistics & Delivery Charges',
      hsnSac: '9968',
      quantity: 1,
      unitPriceInr: effectiveDelivery,
      gstPercent: 0,
      gstAmountInr: 0,
      totalInr: effectiveDelivery,
    });
  }

  const batch = writeBatch(db);

  batch.set(orderRef, {
    orderNumber,
    customerId: params.customerId,
    customerName: params.customerName,
    customerPhone: params.customerPhone,
    customerEmail: params.customerEmail || '',
    fulfilmentType: params.fulfilmentType,
    shippingAddress: params.shippingAddress || 'Store Pickup — Indiranagar Counter, Bengaluru',
    items: orderItems,
    subtotalInr,
    gstTotalInr,
    deliveryFeeInr: effectiveDelivery,
    totalInr,
    paymentStatus: 'unpaid',
    fulfilmentStatus: 'placed',
    invoiceId: invoiceRef.id,
    notes: params.notes || '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: params.customerId,
    updatedBy: params.customerId,
  });

  batch.set(invoiceRef, {
    invoiceNumber,
    customerId: params.customerId,
    customerName: params.customerName,
    customerPhone: params.customerPhone,
    billingAddress: params.shippingAddress || 'Store Pickup — Indiranagar Counter, Bengaluru',
    sourceType: 'order',
    sourceId: orderRef.id,
    lineItems: invoiceLines,
    subtotalInr: subtotalInr + effectiveDelivery,
    gstTotalInr,
    totalInr,
    amountPaidInr: 0,
    balanceDueInr: totalInr,
    status: 'unpaid',
    issueDate: todayInputDateIST(),
    dueDate: todayInputDateIST(),
    notes: `Order ${orderNumber}`,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: params.customerId,
    updatedBy: params.customerId,
  });

  try {
    await batch.commit();
    await createNotification({
      userId: params.customerId,
      title: `Order ${orderNumber} Placed`,
      body: `Invoice ${invoiceNumber} generated for ₹${totalInr.toLocaleString('en-IN')}. Submit UPI or bank payment reference to confirm.`,
      category: 'order',
      linkPath: '/customer/invoices',
      isRead: false,
      createdBy: params.customerId,
    });
    return { orderId: orderRef.id, orderNumber, invoiceId: invoiceRef.id, invoiceNumber };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'orders_and_invoices');
  }
}

export async function submitManualPayment(params: {
  customerId: string;
  customerName: string;
  invoice: Invoice;
  amountInr: number;
  method: 'manual_upi' | 'bank_transfer' | 'cash';
  upiReference: string;
  payerNotes?: string;
  receiptFile?: File | null;
}): Promise<string> {
  const paymentNumber = generateDocNumber('ANM-PAY');
  const paymentRef = doc(collection(db, 'payments'));
  let receiptUrl = '';

  if (params.receiptFile) {
    receiptUrl = await uploadPortalFile(
      `receipts/${params.customerId}/${paymentRef.id}/${Date.now()}_${params.receiptFile.name}`,
      params.receiptFile
    );
  }

  try {
    await setDoc(paymentRef, {
      paymentNumber,
      customerId: params.customerId,
      customerName: params.customerName,
      invoiceId: params.invoice.id!,
      invoiceNumber: params.invoice.invoiceNumber,
      ...(params.invoice.sourceType === 'order' && params.invoice.sourceId
        ? { orderId: params.invoice.sourceId }
        : {}),
      amountInr: params.amountInr,
      method: params.method,
      upiReference: params.upiReference.trim(),
      ...(receiptUrl ? { receiptUrl } : {}),
      payerNotes: params.payerNotes?.trim() || '',
      status: 'pending_verification',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: params.customerId,
      updatedBy: params.customerId,
    });

    await createNotification({
      userId: params.customerId,
      title: `Payment ${paymentNumber} Submitted`,
      body: `Reference ${params.upiReference} for ${params.invoice.invoiceNumber} is awaiting Admin verification.`,
      category: 'billing',
      linkPath: '/customer/invoices',
      isRead: false,
      createdBy: params.customerId,
    });
    return paymentRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'payments');
  }
}

// ---------------- TECHNICIAN PORTAL WORKFLOWS ----------------

export async function updateTechnicianJobWork(params: {
  job: TechnicianJob;
  technicianUid: string;
  status: TechnicianJobStatus;
  workNotes: string;
  installationDetails: string;
  materialsUsed: Array<{ name: string; quantity: number; unit: string }>;
  deviceSerialNumbers: string[];
  beforeFiles?: File[];
  afterFiles?: File[];
}) {
  const beforeUrls = [...(params.job.beforePhotoUrls || [])];
  const afterUrls = [...(params.job.afterPhotoUrls || [])];

  if (params.beforeFiles) {
    for (const file of params.beforeFiles) {
      const url = await uploadPortalFile(
        `jobs/${params.technicianUid}/${params.job.id!}/before_${Date.now()}_${file.name}`,
        file
      );
      beforeUrls.push(url);
    }
  }
  if (params.afterFiles) {
    for (const file of params.afterFiles) {
      const url = await uploadPortalFile(
        `jobs/${params.technicianUid}/${params.job.id!}/after_${Date.now()}_${file.name}`,
        file
      );
      afterUrls.push(url);
    }
  }

  try {
    await updateDoc(doc(db, 'technicianJobs', params.job.id!), {
      status: params.status,
      workNotes: params.workNotes,
      installationDetails: params.installationDetails,
      materialsUsed: params.materialsUsed,
      deviceSerialNumbers: params.deviceSerialNumbers,
      beforePhotoUrls: beforeUrls,
      afterPhotoUrls: afterUrls,
      updatedAt: serverTimestamp(),
      updatedBy: params.technicianUid,
    });

    await createAuditLog({
      actorId: params.technicianUid,
      actorRole: 'technician',
      action: 'UPDATE_JOB_STATUS',
      entityType: 'technicianJobs',
      entityId: params.job.id!,
      summary: `Job ${params.job.jobNumber} updated to "${params.status}"`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `technicianJobs/${params.job.id}`);
  }
}

export async function confirmJobByCustomer(
  jobId: string,
  customerId: string,
  confirmationNote: string
) {
  try {
    await updateDoc(doc(db, 'technicianJobs', jobId), {
      customerConfirmed: true,
      customerConfirmationNote: confirmationNote.trim() || 'Confirmed completed satisfactorily.',
      confirmedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
      updatedBy: customerId,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `technicianJobs/${jobId}`);
  }
}

// ---------------- ADMIN PORTAL WORKFLOWS ----------------

export async function adminCreateTechnicianAccount(params: {
  adminUid: string;
  adminEmail: string;
  email: string;
  displayName: string;
  phone: string;
  specialization: string;
  assignedZone: string;
  temporaryPassword?: string;
}): Promise<{ inviteCreated: boolean; authCreated: boolean; note: string }> {
  const emailLower = params.email.trim().toLowerCase();

  // 1. Always create staffInvites/{emailLower} so Google or Email login maps them securely to technician role
  const invitePayload: Omit<StaffInvite, 'id' | 'createdAt' | 'updatedAt'> & {
    createdAt: unknown;
    updatedAt: unknown;
  } = {
    email: emailLower,
    displayName: params.displayName.trim(),
    phone: params.phone.trim(),
    role: 'technician',
    specialization: params.specialization.trim(),
    assignedZone: params.assignedZone.trim(),
    isActive: true,
    createdBy: params.adminUid,
    updatedBy: params.adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'staffInvites', emailLower), invitePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `staffInvites/${emailLower}`);
  }

  let authCreated = false;
  let note =
    'Technician invite saved. When they sign in with Google or Email using this address, their Technician Portal activates automatically.';

  // 2. Optionally attempt creating Auth user on secondary app if temporaryPassword provided
  if (params.temporaryPassword && params.temporaryPassword.length >= 6) {
    try {
      const secondaryApp = getSecondaryAuthApp();
      const secondaryAuth = getAuth(secondaryApp);
      const cred = await createUserWithEmailAndPassword(
        secondaryAuth,
        emailLower,
        params.temporaryPassword
      );
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        email: emailLower,
        displayName: params.displayName.trim(),
        phone: params.phone.trim(),
        role: 'technician',
        isActive: true,
        preferredLanguage: 'en',
        specialization: params.specialization.trim(),
        assignedZone: params.assignedZone.trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: params.adminUid,
        updatedBy: params.adminUid,
      });
      await sendPasswordResetEmail(secondaryAuth, emailLower).catch(() => {});
      await signOut(secondaryAuth);
      authCreated = true;
      note =
        'Technician Firebase Auth account created and role assigned. A password-reset link was sent so they can set their own password.';
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/operation-not-allowed') {
        note =
          'Staff invitation saved in Firestore. Note: Email/Password provider is currently disabled in Firebase Console, so the technician can sign in with Google using this email.';
      } else if (code === 'auth/email-already-in-use') {
        note = 'Staff invitation saved. This email already has a Firebase account and will receive Technician permissions on next verified sign-in.';
      }
    }
  }

  await createAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    actorRole: 'admin',
    action: 'CREATE_TECHNICIAN',
    entityType: 'staffInvites',
    entityId: emailLower,
    summary: `Provisioned technician account for ${params.displayName} (${emailLower})`,
  });

  return { inviteCreated: true, authCreated, note };
}

export async function adminVerifyPayment(params: {
  adminUid: string;
  adminEmail: string;
  payment: Payment;
  decision: 'verified' | 'rejected';
  rejectionReason?: string;
}) {
  const batch = writeBatch(db);
  const paymentRef = doc(db, 'payments', params.payment.id!);

  batch.update(paymentRef, {
    status: params.decision,
    verifiedBy: params.adminUid,
    verifiedAt: new Date().toISOString(),
    rejectionReason: params.decision === 'rejected' ? params.rejectionReason || 'Reference mismatch' : '',
    updatedAt: serverTimestamp(),
    updatedBy: params.adminUid,
  });

  if (params.decision === 'verified') {
    const invSnap = await getDoc(doc(db, 'invoices', params.payment.invoiceId));
    if (invSnap.exists()) {
      const inv = invSnap.data() as Invoice;
      const newPaid = (inv.amountPaidInr || 0) + params.payment.amountInr;
      const newBalance = Math.max(0, inv.totalInr - newPaid);
      const nextStatus: Invoice['status'] =
        newBalance === 0 ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';

      batch.update(doc(db, 'invoices', params.payment.invoiceId), {
        amountPaidInr: newPaid,
        balanceDueInr: newBalance,
        status: nextStatus,
        updatedAt: serverTimestamp(),
        updatedBy: params.adminUid,
      });

      if (inv.sourceType === 'order' && inv.sourceId && newBalance === 0) {
        batch.update(doc(db, 'orders', inv.sourceId), {
          paymentStatus: 'paid',
          fulfilmentStatus: 'confirmed',
          updatedAt: serverTimestamp(),
          updatedBy: params.adminUid,
        });
      }
    }
  }

  try {
    await batch.commit();
    await createNotification({
      userId: params.payment.customerId,
      title:
        params.decision === 'verified'
          ? `Payment ${params.payment.paymentNumber} Verified`
          : `Payment ${params.payment.paymentNumber} Rejected`,
      body:
        params.decision === 'verified'
          ? `₹${params.payment.amountInr.toLocaleString('en-IN')} verified for invoice ${params.payment.invoiceNumber}.`
          : `Reason: ${params.rejectionReason || 'Reference could not be verified.'}`,
      category: 'billing',
      linkPath: '/customer/invoices',
      isRead: false,
      createdBy: params.adminUid,
    });
    await createAuditLog({
      actorId: params.adminUid,
      actorEmail: params.adminEmail,
      actorRole: 'admin',
      action: params.decision === 'verified' ? 'VERIFY_PAYMENT' : 'REJECT_PAYMENT',
      entityType: 'payments',
      entityId: params.payment.id!,
      summary: `${params.decision.toUpperCase()} payment ${params.payment.paymentNumber} (₹${params.payment.amountInr})`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `payments/${params.payment.id}`);
  }
}

export async function adminAdjustProductStock(params: {
  adminUid: string;
  adminEmail: string;
  product: Product;
  changeQty: number;
  reason: InventoryTransaction['reason'];
  notes?: string;
  referenceId?: string;
}) {
  const prevQty = params.product.stockQty;
  const newQty = Math.max(0, prevQty + params.changeQty);
  const batch = writeBatch(db);

  batch.update(doc(db, 'products', params.product.id!), {
    stockQty: newQty,
    status: newQty === 0 ? 'out_of_stock' : params.product.status === 'out_of_stock' ? 'active' : params.product.status,
    updatedAt: serverTimestamp(),
    updatedBy: params.adminUid,
  });

  const txRef = doc(collection(db, 'inventoryTransactions'));
  batch.set(txRef, {
    productId: params.product.id!,
    productName: params.product.name,
    sku: params.product.sku,
    changeQty: params.changeQty,
    previousQty: prevQty,
    newQty,
    reason: params.reason,
    referenceId: params.referenceId || '',
    notes: params.notes || '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: params.adminUid,
  });

  try {
    await batch.commit();
    await createAuditLog({
      actorId: params.adminUid,
      actorEmail: params.adminEmail,
      actorRole: 'admin',
      action: 'ADJUST_STOCK',
      entityType: 'products',
      entityId: params.product.id!,
      summary: `${params.product.sku} stock ${prevQty} → ${newQty} (${params.reason})`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${params.product.id}`);
  }
}

export async function adminFulfilOrderWithStockDeduction(params: {
  adminUid: string;
  adminEmail: string;
  order: Order;
  nextStatus: Order['fulfilmentStatus'];
}) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', params.order.id!), {
    fulfilmentStatus: params.nextStatus,
    updatedAt: serverTimestamp(),
    updatedBy: params.adminUid,
  });

  // Deduct stock when moving from placed/confirmed into packed
  if (params.order.fulfilmentStatus === 'confirmed' && params.nextStatus === 'packed') {
    for (const item of params.order.items) {
      const prodRef = doc(db, 'products', item.productId);
      const prodSnap = await getDoc(prodRef);
      if (prodSnap.exists()) {
        const prod = prodSnap.data() as Product;
        const nextStock = Math.max(0, prod.stockQty - item.quantity);
        batch.update(prodRef, {
          stockQty: increment(-Math.min(prod.stockQty, item.quantity)),
          updatedAt: serverTimestamp(),
          updatedBy: params.adminUid,
        });
        batch.set(doc(collection(db, 'inventoryTransactions')), {
          productId: item.productId,
          productName: item.name,
          sku: item.sku,
          changeQty: -item.quantity,
          previousQty: prod.stockQty,
          newQty: nextStock,
          reason: 'order_fulfilment',
          referenceId: params.order.orderNumber,
          notes: `Packed for order ${params.order.orderNumber}`,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: params.adminUid,
        });
      }
    }
  }

  try {
    await batch.commit();
    await createNotification({
      userId: params.order.customerId,
      title: `Order ${params.order.orderNumber} Update`,
      body: `Fulfilment status is now "${params.nextStatus.replace(/_/g, ' ')}".`,
      category: 'order',
      linkPath: '/customer/orders',
      isRead: false,
      createdBy: params.adminUid,
    });
    await createAuditLog({
      actorId: params.adminUid,
      actorEmail: params.adminEmail,
      actorRole: 'admin',
      action: 'UPDATE_ORDER_STATUS',
      entityType: 'orders',
      entityId: params.order.id!,
      summary: `Order ${params.order.orderNumber} set to ${params.nextStatus}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${params.order.id}`);
  }
}

export async function adminCreateInvoice(params: {
  adminUid: string;
  adminEmail: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  customerGstin?: string;
  billingAddress?: string;
  sourceType: Invoice['sourceType'];
  sourceId?: string;
  lineItems: InvoiceLineItem[];
  dueDate?: string;
  notes?: string;
}): Promise<string> {
  const invoiceNumber = generateDocNumber('ANM-INV');
  const subtotalInr = params.lineItems.reduce((acc, l) => acc + l.unitPriceInr * l.quantity, 0);
  const gstTotalInr = params.lineItems.reduce((acc, l) => acc + l.gstAmountInr, 0);
  const totalInr = subtotalInr + gstTotalInr;

  try {
    const refDoc = await addDoc(collection(db, 'invoices'), {
      invoiceNumber,
      customerId: params.customerId,
      customerName: params.customerName,
      customerPhone: params.customerPhone || '',
      customerGstin: params.customerGstin || '',
      billingAddress: params.billingAddress || '',
      sourceType: params.sourceType,
      sourceId: params.sourceId || '',
      lineItems: params.lineItems,
      subtotalInr,
      gstTotalInr,
      totalInr,
      amountPaidInr: 0,
      balanceDueInr: totalInr,
      status: 'unpaid',
      issueDate: todayInputDateIST(),
      dueDate: params.dueDate || todayInputDateIST(),
      notes: params.notes || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: params.adminUid,
      updatedBy: params.adminUid,
    });

    await createNotification({
      userId: params.customerId,
      title: `New Invoice ${invoiceNumber}`,
      body: `Invoice generated for ₹${totalInr.toLocaleString('en-IN')}. View and pay in your portal.`,
      category: 'billing',
      linkPath: '/customer/invoices',
      isRead: false,
      createdBy: params.adminUid,
    });

    await createAuditLog({
      actorId: params.adminUid,
      actorEmail: params.adminEmail,
      actorRole: 'admin',
      action: 'CREATE_INVOICE',
      entityType: 'invoices',
      entityId: refDoc.id,
      summary: `Generated invoice ${invoiceNumber} for ${params.customerName} (₹${totalInr})`,
    });
    return refDoc.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'invoices');
  }
}

export async function adminAssignJob(params: {
  adminUid: string;
  adminEmail: string;
  jobType: TechnicianJob['jobType'];
  sourceRefId?: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceAddress: string;
  technician: UserAccount;
  scheduledDate?: string;
  timeSlot?: string;
  createAppointment?: boolean;
}) {
  const jobNumber = generateDocNumber('ANM-JOB');
  const batch = writeBatch(db);
  const jobRef = doc(collection(db, 'technicianJobs'));

  batch.set(jobRef, {
    jobNumber,
    jobType: params.jobType,
    sourceRefId: params.sourceRefId || '',
    customerId: params.customerId,
    customerName: params.customerName,
    customerPhone: params.customerPhone,
    serviceAddress: params.serviceAddress,
    technicianId: params.technician.uid,
    technicianName: params.technician.displayName,
    scheduledDate: params.scheduledDate || todayInputDateIST(),
    status: 'Assigned',
    workNotes: '',
    materialsUsed: [],
    deviceSerialNumbers: [],
    installationDetails: '',
    beforePhotoUrls: [],
    afterPhotoUrls: [],
    customerConfirmed: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: params.adminUid,
    updatedBy: params.adminUid,
  });

  if (params.createAppointment) {
    const apptRef = doc(collection(db, 'appointments'));
    const purpose: Appointment['purpose'] =
      params.jobType === 'internet_install'
        ? 'internet_install'
        : params.jobType === 'cctv_survey'
        ? 'cctv_survey'
        : params.jobType === 'cctv_install'
        ? 'cctv_install'
        : 'support_visit';

    batch.set(apptRef, {
      customerId: params.customerId,
      customerName: params.customerName,
      customerPhone: params.customerPhone,
      serviceAddress: params.serviceAddress,
      purpose,
      relatedRequestId: params.sourceRefId || jobRef.id,
      technicianId: params.technician.uid,
      technicianName: params.technician.displayName,
      scheduledDate: params.scheduledDate || todayInputDateIST(),
      timeSlot: params.timeSlot || '10:00 AM - 01:00 PM',
      status: 'scheduled',
      notes: `Assigned to ${params.technician.displayName}`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: params.adminUid,
      updatedBy: params.adminUid,
    });
  }

  try {
    await batch.commit();
    await createNotification({
      userId: params.technician.uid,
      title: `New Job ${jobNumber} Assigned`,
      body: `${params.jobType.replace('_', ' ')} at ${params.serviceAddress}`,
      category: 'job',
      linkPath: `/technician/jobs/${jobRef.id}`,
      isRead: false,
      createdBy: params.adminUid,
    });
    await createNotification({
      userId: params.customerId,
      title: `Technician Assigned (${params.technician.displayName})`,
      body: `Scheduled for ${params.scheduledDate || 'upcoming slot'}. Job Ref: ${jobNumber}`,
      category: 'service',
      linkPath: '/customer/appointments',
      isRead: false,
      createdBy: params.adminUid,
    });
    await createAuditLog({
      actorId: params.adminUid,
      actorEmail: params.adminEmail,
      actorRole: 'admin',
      action: 'ASSIGN_TECHNICIAN_JOB',
      entityType: 'technicianJobs',
      entityId: jobRef.id,
      summary: `Assigned ${jobNumber} to ${params.technician.displayName}`,
    });
    return jobRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'technicianJobs');
  }
}

export async function listTechnicians(): Promise<UserAccount[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'users'), where('role', '==', 'technician'), limit(50))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as UserAccount) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function listAllCollection<T>(colName: string, orderByField?: string, maxCount = 100): Promise<T[]> {
  try {
    const q = orderByField
      ? query(collection(db, colName), orderBy(orderByField, 'desc'), limit(maxCount))
      : query(collection(db, colName), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colName);
  }
}
