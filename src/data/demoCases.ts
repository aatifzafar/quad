import type { InvestigateRequest } from '../../shared/types';

export interface DemoCaseTemplate extends InvestigateRequest {
  caseId: string;
  title: string;
  tag: string;
  shortDescription: string;
}

export const DEMO_CASES: DemoCaseTemplate[] = [
  {
    caseId: 'CASE-001',
    title: 'CASE 001: DIGITAL ARREST',
    tag: 'Simulated • Video Call Extortion',
    shortDescription:
      'Caller claims to be a CBI officer, threatens the victim with arrest over an illegal parcel, and demands ₹25,000.',
    sourceType: 'Call Transcript & WhatsApp Video',
    moneyTransferred: false,
    isSimulated: true,
    text: 'This is Inspector Vikram Rao from CBI Mumbai Crime Branch (+91-9820411223). Your Aadhaar was linked to a FedEx parcel with MDMA drugs. You are under digital arrest. Stay on this Skype video call, do not tell your family, and transfer ₹25,000 to the RBI verification safe account immediately to avoid jail.',
  },
  {
    caseId: 'CASE-002',
    title: 'CASE 002: BANK KYC FRAUD',
    tag: 'Simulated • Phishing & OTP Harvest',
    shortDescription:
      'WhatsApp message claims the victim’s bank account will be blocked and requests OTP verification via a suspicious link.',
    sourceType: 'WhatsApp Message',
    moneyTransferred: false,
    isSimulated: true,
    text: 'URGENT SBI ALERT: Your YONO bank account will be blocked today at 6 PM due to pending PAN KYC. Click http://bit.ly/sbi-kyc-update-now and enter your OTP and debit card PIN within 30 minutes or call +91-9123456780.',
  },
  {
    caseId: 'CASE-003',
    title: 'CASE 003: FAKE JOB NETWORK',
    tag: 'Simulated • Advance-Fee Recruitment Scam',
    shortDescription:
      'Recruiter promises high daily earnings for simple online tasks and requests an initial registration payment.',
    sourceType: 'WhatsApp / Telegram Message',
    moneyTransferred: true,
    isSimulated: true,
    text: 'Hello! Work-from-home part-time job offer from HR Priya (+91-9988776655). Earn ₹4,500 daily liking YouTube videos. Pay ₹2,000 registration fee at http://tinyurl.com/vip-task-join to unlock guaranteed prepaid tasks. Keep this offer confidential.',
  },
];
