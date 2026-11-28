import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

function getStateFilePath() {
  const rootPath = path.resolve(process.cwd(), '../..');
  return path.join(rootPath, '.dev-account-state.json');
}

export type MessageSenderRole =
  | 'buyer'
  | 'seller'
  | 'system'
  | 'support'
  | 'support_admin'
  | 'super_admin';

export interface ChatMessagePayload {
  id: string;
  sender: MessageSenderRole;
  senderName: string;
  text: string;
  timestamp: string;
  channel?: 'counterparty' | 'support';
  roleBadge?: string;
  isProofAttachment?: boolean;
  attachmentName?: string;
  evidenceList?: Array<{ name: string; dataUrl: string; path?: string }>;
}

export interface DisputeRecordPayload {
  id: string;
  orderId: string;
  status: 'AWAITING_ADMIN_DECISION' | 'RESOLVED_RELEASED' | 'RESOLVED_REFUNDED';
  cryptoAmount: number;
  asset: string;
  fiatAmount: number;
  buyerClaim: string;
  buyerUtr: string;
  buyerEvidence?: string;
  evidenceObjectPath?: string;
  evidenceFiles?: Array<{ name: string; type?: string; dataUrl: string; storagePath?: string }>;
  chatHistory?: ChatMessagePayload[];
  sellerClaim: string;
  sellerEvidence: string;
  resolutionCode: 'RELEASE_TO_BUYER' | 'REFUND_TO_SELLER' | null;
  resolutionReason: string | null;
  resolvedAt: string | null;
}

const DEFAULT_DISPUTE: DisputeRecordPayload = {
  id: 'DISP-2024-001',
  orderId: 'ORD-3600',
  status: 'AWAITING_ADMIN_DECISION',
  cryptoAmount: 250.0,
  asset: 'USDT',
  fiatAmount: 22362.5,
  buyerClaim: 'Sent ₹22,362.50 via UPI',
  buyerUtr: '428901847192',
  sellerClaim: 'Payment not received in ICICI',
  sellerEvidence: 'Bank statement uploaded',
  chatHistory: [
    {
      id: 'msg-seed-1',
      sender: 'system',
      senderName: 'RAMP-FLOW Protocol',
      text: 'Order ORD-3600 created. 250.00 USDT locked in custodial safe.',
      timestamp: '10:15 AM',
    },
    {
      id: 'msg-seed-2',
      sender: 'seller',
      senderName: 'ApexOTC_Desk',
      text: 'Hello! Please transfer ₹22,362.50 to ICICI Bank UPI. Do NOT write crypto or USDT in remarks.',
      timestamp: '10:16 AM',
    },
    {
      id: 'msg-seed-3',
      sender: 'buyer',
      senderName: '@trader_shyam',
      text: 'Payment sent via Google Pay UPI. Bank UTR is 428901847192. Attached receipt.',
      timestamp: '10:21 AM',
      isProofAttachment: true,
      attachmentName: 'gpay_transfer_slip.png',
    },
    {
      id: 'msg-seed-4',
      sender: 'seller',
      senderName: 'ApexOTC_Desk',
      text: 'Checking my netbanking app... nothing credited yet. Please re-verify beneficiary VPA.',
      timestamp: '10:25 AM',
    },
    {
      id: 'msg-seed-5',
      sender: 'system',
      senderName: 'Compliance Officer',
      text: 'DISPUTE RAISED #DISP-2024-001: Trade under dispute. Reason: Payment transferred but counterparty has not released. Transaction UTR: 428901847192. Connecting senior mediation officer.',
      timestamp: '10:28 AM',
    },
    {
      id: 'msg-seed-6',
      sender: 'support',
      senderName: 'Support Officer Alex',
      text: 'Hello, this is Support Officer Alex. I have frozen this trade for compliance mediation. Both parties are requested to remain in this chat while we examine bank UTR and account logs.',
      timestamp: '10:29 AM',
    },
  ],
  resolutionCode: null,
  resolutionReason: null,
  resolvedAt: null,
};

function readAllDisputes(): Record<string, DisputeRecordPayload> {
  try {
    const filePath = getStateFilePath();
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed.__disputes__ && typeof parsed.__disputes__ === 'object') {
        return parsed.__disputes__;
      }
    }
  } catch (err) {
    console.error('Failed to read disputes from .dev-account-state.json', err);
  }
  return { 'DISP-2024-001': DEFAULT_DISPUTE };
}

function writeDisputes(disputes: Record<string, DisputeRecordPayload>) {
  try {
    const filePath = getStateFilePath();
    const existing = fs.existsSync(filePath)
      ? JSON.parse(fs.readFileSync(filePath, 'utf-8'))
      : {};
    existing.__disputes__ = disputes;
    fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to write disputes to .dev-account-state.json', err);
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const disputeId = searchParams.get('id');
  const disputes = readAllDisputes();

  if (disputeId && disputes[disputeId]) {
    return NextResponse.json(disputes[disputeId]);
  }

  return NextResponse.json(disputes);
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<DisputeRecordPayload>;
    const id = body.id || 'DISP-2024-001';
    const disputes = readAllDisputes();

    const existing = disputes[id] || DEFAULT_DISPUTE;
    const updated: DisputeRecordPayload = {
      ...existing,
      ...body,
      id,
    };

    disputes[id] = updated;
    writeDisputes(disputes);

    return NextResponse.json({ ok: true, dispute: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Invalid dispute body' },
      { status: 400 },
    );
  }
}
