import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

function getStateFilePath() {
  // apps/web is cwd -> root is two levels up
  const rootPath = path.resolve(process.cwd(), '../..');
  return path.join(rootPath, '.dev-account-state.json');
}

function readState(): Record<string, { accountStatus: string; statusReason: string | null }> {
  try {
    const filePath = getStateFilePath();
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('Failed to read .dev-account-state.json', err);
  }
  return {};
}

function writeState(data: Record<string, { accountStatus: string; statusReason: string | null }>) {
  try {
    const filePath = getStateFilePath();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to write .dev-account-state.json', err);
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const walletName = searchParams.get('wallet') || 'crow_trader';

  const state = readState();
  const userRecord = state[walletName] || {
    accountStatus: 'ACTIVE',
    statusReason: null,
  };

  return NextResponse.json({
    walletName,
    accountStatus: userRecord.accountStatus,
    statusReason: userRecord.statusReason,
    isBlocked: userRecord.accountStatus === 'BLOCKED' || userRecord.accountStatus === 'BANNED',
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const walletName = body.walletName || 'crow_trader';
    const accountStatus = body.accountStatus || 'ACTIVE';
    const statusReason = body.statusReason || null;

    const state = readState();
    state[walletName] = { accountStatus, statusReason };
    writeState(state);

    return NextResponse.json({
      success: true,
      walletName,
      accountStatus,
      statusReason,
      isBlocked: accountStatus === 'BLOCKED' || accountStatus === 'BANNED',
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: String(err) }, { status: 400 });
  }
}
