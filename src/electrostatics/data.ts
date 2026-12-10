import { ChargeState } from '../types';

export interface RubMaterialDef {
  id: 'wool' | 'fleece' | 'metal';
  name: string;
  color: string;
  stroke: string;
  transfersElectrons: boolean;
  electronGain: number;
  explanation: string;
}

export const RUB_MATERIALS: RubMaterialDef[] = [
  {
    id: 'wool',
    name: 'Wool Cloth',
    color: '#7e4e8a',
    stroke: '#d8b4fe',
    transfersElectrons: true,
    electronGain: 4,
    explanation:
      'Wool gives up electrons easily when rubbed against rubber! The balloon gained 4 extra electrons (net negative charge −4), while the wool lost 4 electrons (net positive charge +4).',
  },
  {
    id: 'fleece',
    name: 'Dry Fleece Sleeve',
    color: '#2b5876',
    stroke: '#9ceeff',
    transfersElectrons: true,
    electronGain: 3,
    explanation:
      'Dry fleece also transfers electrons onto the rubber balloon through friction! Protons stay anchored in atomic nuclei while electrons move onto the balloon.',
  },
  {
    id: 'metal',
    name: 'Grounded Metal Rod',
    color: '#6b7d8f',
    stroke: '#c8d6e5',
    transfersElectrons: false,
    electronGain: 0,
    explanation:
      'A grounded metal conductor lets electrons drain away instead of holding a localized static imbalance. Try rubbing the rubber balloon with an insulating fabric like wool or fleece!',
  },
];

export interface ForcePairDef {
  id: string;
  title: string;
  leftCharge: 'positive' | 'negative';
  rightCharge: 'positive' | 'negative';
  leftLabel: string;
  rightLabel: string;
  outcome: 'attract' | 'repel';
  phase: 'guided' | 'independent';
  context: string;
  explanation: string;
}

export const FORCE_SCENARIOS: ForcePairDef[] = [
  {
    id: 'guided_neg_neg',
    title: 'Pair 1: Negative (−) & Negative (−)',
    leftCharge: 'negative',
    rightCharge: 'negative',
    leftLabel: 'Sphere A (−)',
    rightLabel: 'Sphere B (−)',
    outcome: 'repel',
    phase: 'guided',
    context: 'Two spheres that both gained extra electrons.',
    explanation: 'Both spheres carry a negative (−) charge. Objects with like charges REPEL each other without touching!',
  },
  {
    id: 'guided_pos_pos',
    title: 'Pair 2: Positive (+) & Positive (+)',
    leftCharge: 'positive',
    rightCharge: 'positive',
    leftLabel: 'Sphere A (+)',
    rightLabel: 'Sphere B (+)',
    outcome: 'repel',
    phase: 'guided',
    context: 'Two spheres that both lost electrons.',
    explanation: 'Both spheres carry a positive (+) charge. Like charges always REPEL across empty space!',
  },
  {
    id: 'guided_pos_neg',
    title: 'Pair 3: Positive (+) & Negative (−)',
    leftCharge: 'positive',
    rightCharge: 'negative',
    leftLabel: 'Sphere A (+)',
    rightLabel: 'Sphere B (−)',
    outcome: 'attract',
    phase: 'guided',
    context: 'One positively charged sphere and one negatively charged sphere.',
    explanation: 'Opposite charges (+ and −) ATTRACT each other—pulling together even before making contact!',
  },
  {
    id: 'ind_two_balloons',
    title: 'Challenge A: Two Balloons Rubbed with Wool',
    leftCharge: 'negative',
    rightCharge: 'negative',
    leftLabel: 'Balloon 1 (−)',
    rightLabel: 'Balloon 2 (−)',
    outcome: 'repel',
    phase: 'independent',
    context: 'Both rubber balloons were rubbed with wool cloth, so both gained electrons.',
    explanation: 'Both balloons gained electrons and became negatively charged (−). Like charges repel, so they swing apart!',
  },
  {
    id: 'ind_balloon_wool',
    title: 'Challenge B: Charged Balloon & Wool Cloth',
    leftCharge: 'negative',
    rightCharge: 'positive',
    leftLabel: 'Balloon (−)',
    rightLabel: 'Wool Cloth (+)',
    outcome: 'attract',
    phase: 'independent',
    context: 'The balloon gained electrons (−) from the wool cloth, leaving the wool positive (+).',
    explanation: 'Because the balloon is negative (−) and the wool is positive (+), these opposite charges attract!',
  },
  {
    id: 'ind_two_glass',
    title: 'Challenge C: Two Positively Charged Glass Rods',
    leftCharge: 'positive',
    rightCharge: 'positive',
    leftLabel: 'Glass Rod 1 (+)',
    rightLabel: 'Glass Rod 2 (+)',
    outcome: 'repel',
    phase: 'independent',
    context: 'Both glass rods lost electrons to silk cloth, leaving both positively charged (+).',
    explanation: 'Both rods carry positive (+) charges. Like charges repel each other at a distance!',
  },
  {
    id: 'ind_comb_strip',
    title: 'Challenge D: Plastic Comb (−) & Glass Rod (+)',
    leftCharge: 'negative',
    rightCharge: 'positive',
    leftLabel: 'Plastic Comb (−)',
    rightLabel: 'Glass Rod (+)',
    outcome: 'attract',
    phase: 'independent',
    context: 'A negatively charged plastic comb approaches a positively charged glass rod.',
    explanation: 'Opposite charges (− and +) pull toward each other via non-contact electric attraction!',
  },
];

export interface UnknownSphereDef {
  id: 'alpha' | 'beta' | 'gamma';
  code: string;
  color: string;
  stroke: string;
  actualCharge: ChargeState;
  negRodResult: 'attract' | 'repel';
  posRodResult: 'attract' | 'repel';
  evidenceChoices: Array<{
    id: string;
    text: string;
    correct: boolean;
    feedback: string;
  }>;
}

export const UNKNOWN_SPHERES: UnknownSphereDef[] = [
  {
    id: 'gamma',
    code: 'Sphere Gamma',
    color: '#1b4965',
    stroke: '#62b6cb',
    actualCharge: 'negative',
    negRodResult: 'repel',
    posRodResult: 'attract',
    evidenceChoices: [
      {
        id: 'g_correct',
        text: 'It repelled the known negative (−) rod, which proves Sphere Gamma has a like negative (−) net charge.',
        correct: true,
        feedback:
          'Spot-on scientific reasoning! Only two like charges repel each other, so repelling the negative (−) reference rod decisively proves Sphere Gamma is NEGATIVE.',
      },
      {
        id: 'g_neutral',
        text: 'It must be neutral because neutral objects repel negative rods.',
        correct: false,
        feedback:
          'Check your earlier Balloon Experiment! Neutral objects are ATTRACTED to charged rods via charge redistribution—they never repel a charged rod.',
      },
      {
        id: 'g_pos',
        text: 'It is positive because like charges attract and opposite charges repel.',
        correct: false,
        feedback:
          'Careful—that rule is flipped! Like charges REPEL, and opposite charges ATTRACT.',
      },
    ],
  },
  {
    id: 'alpha',
    code: 'Sphere Alpha',
    color: '#4c2b59',
    stroke: '#d8b4fe',
    actualCharge: 'positive',
    negRodResult: 'attract',
    posRodResult: 'repel',
    evidenceChoices: [
      {
        id: 'a_correct',
        text: 'It attracted the negative (−) rod AND repelled the positive (+) rod—repulsion from (+) proves Sphere Alpha is positively charged.',
        correct: true,
        feedback:
          'Excellent evidence-based conclusion! Attracting (−) alone could mean positive OR neutral, but repelling the positive (+) rod proves Sphere Alpha is POSITIVE.',
      },
      {
        id: 'a_only_neg',
        text: 'Attracting the negative (−) rod alone was enough to prove it is positive.',
        correct: false,
        feedback:
          'Wait—remember our key rule! A charged negative rod attracts BOTH positive AND neutral objects. Repulsion from the positive (+) rod is what proves it is positive!',
      },
      {
        id: 'a_neutral',
        text: 'It is neutral because it was attracted to the negative rod.',
        correct: false,
        feedback:
          'Look at BOTH tests: Sphere Alpha REPELLED the positive (+) rod! A neutral object would be attracted to both rods.',
      },
    ],
  },
  {
    id: 'beta',
    code: 'Sphere Beta',
    color: '#2b4a42',
    stroke: '#7ce5c2',
    actualCharge: 'neutral',
    negRodResult: 'attract',
    posRodResult: 'attract',
    evidenceChoices: [
      {
        id: 'b_correct',
        text: 'It was attracted to BOTH the negative (−) rod and the positive (+) rod with zero repulsion—proving Sphere Beta is neutral (charge redistribution).',
        correct: true,
        feedback:
          'Masterful investigation! A positively charged sphere would repel (+), and a negatively charged sphere would repel (−). Attracting BOTH rods proves Sphere Beta is NEUTRAL!',
      },
      {
        id: 'b_pos',
        text: 'It is positive because it attracted the negative (−) rod.',
        correct: false,
        feedback:
          'Compare BOTH test results! If Sphere Beta were positive, it would have REPELLED the positive (+) rod—instead it was attracted to both!',
      },
      {
        id: 'b_both',
        text: 'It has both a net positive charge and a net negative charge at the same time.',
        correct: false,
        feedback:
          'An object with equal positive protons and negative electrons has a net charge of ZERO—we call that electrically NEUTRAL, and its charges redistribute near a charged rod.',
      },
    ],
  },
];
