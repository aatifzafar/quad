import { Type, type Schema } from '@google/genai';
import type {
  EvidenceIntelligenceOutput,
  GraphEdgeData,
  GraphNodeData,
  RelationshipIntelligenceOutput,
} from '../../shared/types.js';
import { isGeminiConfigured, runGeminiStructured } from '../geminiClient.js';
import type { ValidatedEvidenceInput } from '../validation.js';

const SYSTEM_PROMPT = `You are AGENT 03: RELATIONSHIP INTELLIGENCE in OPERATION ZERO.
Role: Entity and relationship investigation for an interactive knowledge graph.
Build nodes (phone, person, organisation, website, payment, message, event) and edges connecting them.
CRITICAL RULES:
- Distinguish "extracted" relationships (directly stated in the evidence) from "verified" relationships.
- NEVER invent connections or claim that unrelated entities belong to the same real-world fraud network.`;

const SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    nodes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          label: { type: Type.STRING },
          nodeType: {
            type: Type.STRING,
            enum: ['phone', 'person', 'organisation', 'website', 'payment', 'message', 'event'],
          },
          details: { type: Type.STRING },
          sourceRef: { type: Type.STRING },
          riskTag: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
        },
        required: ['id', 'label', 'nodeType', 'details', 'sourceRef', 'riskTag'],
      },
    },
    edges: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          source: { type: Type.STRING },
          target: { type: Type.STRING },
          label: { type: Type.STRING },
          relationshipKind: { type: Type.STRING, enum: ['extracted', 'verified'] },
          evidenceRef: { type: Type.STRING },
        },
        required: ['id', 'source', 'target', 'label', 'relationshipKind', 'evidenceRef'],
      },
    },
  },
  required: ['summary', 'nodes', 'edges'],
};

export function runDeterministicRelationshipAgent(
  input: ValidatedEvidenceInput,
  evidence: EvidenceIntelligenceOutput
): RelationshipIntelligenceOutput {
  const nodes: GraphNodeData[] = [];
  const edges: GraphEdgeData[] = [];

  const rootId = 'node-message-1';
  nodes.push({
    id: rootId,
    label: input.sourceType || 'Submitted Evidence',
    nodeType: 'message',
    details: input.title,
    sourceRef: 'Submitted Evidence',
    riskTag: 'medium',
  });

  let edgeIdx = 1;
  const addLink = (
    id: string,
    label: string,
    nodeType: GraphNodeData['nodeType'],
    details: string,
    edgeLabel: string,
    riskTag: GraphNodeData['riskTag'],
    relationshipKind: GraphEdgeData['relationshipKind'] = 'extracted'
  ) => {
    nodes.push({
      id,
      label,
      nodeType,
      details,
      sourceRef: input.sourceType || 'Submitted Evidence',
      riskTag,
    });
    edges.push({
      id: `edge-${edgeIdx++}`,
      source: rootId,
      target: id,
      label: edgeLabel,
      relationshipKind,
      evidenceRef: input.sourceType || 'Submitted Evidence',
    });
  };

  evidence.names.forEach((name, i) =>
    addLink(`node-person-${i}`, name, 'person', 'Claimed caller/sender identity', 'claims identity', 'high')
  );
  evidence.organisationsAndClaims.forEach((org, i) =>
    addLink(`node-org-${i}`, org, 'organisation', 'Organisation named in evidence (unverified)', 'impersonates / references', 'high')
  );
  evidence.phoneNumbers.forEach((phone, i) =>
    addLink(`node-phone-${i}`, phone, 'phone', 'Phone number extracted from evidence', 'contact number', 'medium')
  );
  evidence.urls.forEach((url, i) =>
    addLink(`node-url-${i}`, url, 'website', 'External URL extracted from evidence', 'directs victim to', 'high')
  );
  evidence.monetaryAmounts.forEach((amt, i) =>
    addLink(`node-pay-${i}`, amt, 'payment', 'Monetary demand extracted from evidence', 'demands payment', 'high')
  );
  evidence.threatsAndDemands.forEach((threat, i) =>
    addLink(`node-event-${i}`, threat, 'event', 'Threat or coercive event in evidence', 'asserts threat', 'high')
  );

  // Connect person -> organisation if both exist in the same message
  if (evidence.names.length > 0 && evidence.organisationsAndClaims.length > 0) {
    edges.push({
      id: `edge-${edgeIdx++}`,
      source: 'node-person-0',
      target: 'node-org-0',
      label: 'claims affiliation (unverified)',
      relationshipKind: 'extracted',
      evidenceRef: input.sourceType || 'Submitted Evidence',
    });
  }

  return {
    summary: `Mapped ${nodes.length} entity node(s) and ${edges.length} extracted relationship(s) from the submitted evidence.`,
    nodes,
    edges,
  };
}

export async function runRelationshipAgent(
  input: ValidatedEvidenceInput,
  evidence: EvidenceIntelligenceOutput
): Promise<RelationshipIntelligenceOutput> {
  if (!isGeminiConfigured()) {
    return runDeterministicRelationshipAgent(input, evidence);
  }

  try {
    const prompt = `Build a relationship graph strictly from this evidence.\nSource: ${input.sourceType}\nTitle: ${input.title}\nText: ${input.text}\n\nExtracted entities:\n${JSON.stringify(evidence, null, 2)}`;
    return await runGeminiStructured<RelationshipIntelligenceOutput>({
      systemInstruction: SYSTEM_PROMPT,
      prompt,
      schema: SCHEMA,
    });
  } catch {
    return runDeterministicRelationshipAgent(input, evidence);
  }
}
