// Agent Factory, part 2: the Agent Card is generated from the spec, so what an agent says it does (the card)
// and how it is configured (the spec) can never drift apart.
import { A2A_PROTOCOL_VERSION, type AgentCard } from '@a2a-js/sdk';
import type { AgentSpec } from './spec.js';

export function buildCard(spec: AgentSpec, url: string): AgentCard {
  return {
    name: spec.name,
    description: spec.description,
    version: spec.version,
    supportedInterfaces: [{ url, protocolBinding: 'JSONRPC', tenant: '', protocolVersion: A2A_PROTOCOL_VERSION }],
    provider: { organization: 'State Pension Services (lab)', url: 'https://pensions.example.gov.in' },
    capabilities: { streaming: true, pushNotifications: false, extensions: [], extendedAgentCard: false },
    securitySchemes: {},
    securityRequirements: [],
    defaultInputModes: ['application/json'],
    defaultOutputModes: ['application/json', 'text/plain'],
    skills: [{
      id: spec.skill.id, name: spec.skill.name, description: spec.skill.description,
      tags: [spec.kind, ...spec.skill.tags], examples: spec.skill.examples,
      inputModes: ['application/json'], outputModes: ['application/json'], securityRequirements: [],
    }],
    documentationUrl: '',
    signatures: [],
  } as AgentCard;
}
