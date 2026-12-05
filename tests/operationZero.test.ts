import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { runOrchestratedInvestigation } from '../server/orchestrator.js';
import { DEMO_CASES } from '../src/data/demoCases.js';

describe('OPERATION ZERO Multi-Agent Investigation System', () => {
  it('runs all 5 agents, emits timeline transitions, and resolves Agent Debate for CASE 001 (Digital Arrest)', async () => {
    const demo = DEMO_CASES[0];
    const timelineSnapshots: number[] = [];

    const report = await runOrchestratedInvestigation(
      {
        caseId: demo.caseId,
        title: demo.title,
        sourceType: demo.sourceType,
        text: demo.text,
        moneyTransferred: demo.moneyTransferred,
        isSimulated: true,
      },
      (timeline) => {
        timelineSnapshots.push(timeline.filter((t) => t.status === 'Completed' || t.status === 'Needs review').length);
      }
    );

    expect(report.riskLevel).toBe('CRITICAL');
    expect(report.riskScore).toBeGreaterThanOrEqual(75);
    expect(report.evidence.phoneNumbers).toContain('+91-9820411223');
    expect(report.evidence.monetaryAmounts.length).toBeGreaterThan(0);
    expect(report.socialEngineering.tactics.length).toBeGreaterThanOrEqual(3);
    expect(report.relationship.nodes.length).toBeGreaterThanOrEqual(3);
    expect(report.relationship.edges.every((e) => e.relationshipKind === 'extracted')).toBe(true);
    expect(report.verification.contradictedCount).toBeGreaterThanOrEqual(1);
    expect(report.debate.hasDisagreement).toBe(true);
    expect(report.debate.trail).toHaveLength(5);
    expect(report.intervention.reportingChannels.call1930Recommended).toBe(false);
    expect(report.intervention.reportingChannels.chakshuUrl).toBe('https://sancharsaathi.gov.in/sfc/');
    expect(timelineSnapshots[timelineSnapshots.length - 1]).toBe(5);
  });

  it('investigates CASE 002 (Bank KYC Fraud) and flags suspicious URL + OTP harvesting', async () => {
    const demo = DEMO_CASES[1];
    const report = await runOrchestratedInvestigation({
      caseId: demo.caseId,
      title: demo.title,
      sourceType: demo.sourceType,
      text: demo.text,
      moneyTransferred: demo.moneyTransferred,
      isSimulated: true,
    });

    expect(['CRITICAL', 'HIGH']).toContain(report.riskLevel);
    expect(report.evidence.urls.some((u) => u.includes('bit.ly'))).toBe(true);
    expect(
      report.socialEngineering.tactics.some((t) => t.tactic === 'OTP and credential harvesting')
    ).toBe(true);
    expect(report.verification.claims.some((c) => c.status === 'Contradicted by evidence')).toBe(true);
  });

  it('investigates CASE 003 (Fake Job Network) and recommends 1930 when moneyTransferred is true', async () => {
    const demo = DEMO_CASES[2];
    const report = await runOrchestratedInvestigation({
      caseId: demo.caseId,
      title: demo.title,
      sourceType: demo.sourceType,
      text: demo.text,
      moneyTransferred: true,
      isSimulated: true,
    });

    expect(['CRITICAL', 'HIGH']).toContain(report.riskLevel);
    expect(report.intervention.reportingChannels.call1930Recommended).toBe(true);
    expect(report.intervention.reportingChannels.cybercrimeUrl).toBe('https://cybercrime.gov.in/');
  });

  it('validates API inputs and serves /api/health and /api/investigate', async () => {
    const app = createApp();

    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.ok).toBe(true);

    const badEmpty = await request(app).post('/api/investigate').send({ text: '   ' });
    expect(badEmpty.status).toBe(400);

    const badMime = await request(app).post('/api/investigate').send({
      text: 'Check image',
      imageBase64: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    });
    expect(badMime.status).toBe(400);

    const validRes = await request(app).post('/api/investigate').send({
      title: 'Quick API Check',
      text: 'CBI officer demanding ₹10,000 transfer on video call.',
      moneyTransferred: false,
    });
    expect(validRes.status).toBe(200);
    expect(validRes.body.caseId).toBeTruthy();
    expect(validRes.body.timeline).toHaveLength(5);
  });
});
