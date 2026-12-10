export type MaterialClass = 'conductor' | 'insulator';

export interface MaterialSample {
  id: string;
  name: string;
  shortLabel: string;
  categoryHint: string;
  conducts: boolean;
  classification: MaterialClass;
  currentLevel: number; // 0..100 for ammeter display
  color: string;
  stroke: string;
  textureStyle: 'metallic' | 'striped' | 'glossy' | 'matte' | 'wood' | 'woven' | 'crystal';
  explanation: string;
  everydayUse: string;
}

export interface MysterySample {
  id: string;
  code: string;
  name: string;
  appearance: string;
  conducts: boolean;
  classification: MaterialClass;
  currentLevel: number;
  color: string;
  stroke: string;
  revealName: string;
  explainChoices: Array<{
    id: string;
    text: string;
    correct: boolean;
    feedback: string;
  }>;
}

export const EXPERIMENT_MATERIALS: MaterialSample[] = [
  {
    id: 'copper_wire',
    name: 'Copper Wire',
    shortLabel: 'Copper Wire',
    categoryHint: 'Reddish-orange metal strand',
    conducts: true,
    classification: 'conductor',
    currentLevel: 96,
    color: '#d97b43',
    stroke: '#ffbe8a',
    textureStyle: 'metallic',
    explanation:
      'Copper is a metal packed with mobile electrons that move easily when pushed by a voltage source, allowing strong electric current to flow.',
    everydayUse: 'Used inside household wiring, power cords, and circuit boards.',
  },
  {
    id: 'paper_clip',
    name: 'Metal Paper Clip',
    shortLabel: 'Paper Clip',
    categoryHint: 'Bent steel metal loop',
    conducts: true,
    classification: 'conductor',
    currentLevel: 84,
    color: '#9fb4c7',
    stroke: '#e3f1fc',
    textureStyle: 'metallic',
    explanation:
      'Steel is a metallic alloy containing mobile electrons, so it completes the conducting pathway and illuminates the bulb.',
    everydayUse: 'Metal fasteners and contacts conduct electricity in clips and connectors.',
  },
  {
    id: 'aluminum_strip',
    name: 'Aluminum Strip',
    shortLabel: 'Aluminum Strip',
    categoryHint: 'Lightweight silvery metal bar',
    conducts: true,
    classification: 'conductor',
    currentLevel: 90,
    color: '#b8cad9',
    stroke: '#eef7ff',
    textureStyle: 'metallic',
    explanation:
      'Aluminum is a lightweight metal with mobile electrons that carry electric current effectively across the gap.',
    everydayUse: 'Commonly used in overhead power transmission lines because it conducts well and is lightweight.',
  },
  {
    id: 'plastic_strip',
    name: 'Plastic Strip',
    shortLabel: 'Plastic Strip',
    categoryHint: 'Smooth blue polymer bar',
    conducts: false,
    classification: 'insulator',
    currentLevel: 0,
    color: '#2c7bb6',
    stroke: '#7cc6f7',
    textureStyle: 'glossy',
    explanation:
      'Plastic is a polymer whose electrons are tightly bound to their atoms, strongly resisting electric charge flow so the bulb stays off.',
    everydayUse: 'Used to coat electrical wires, light switch plates, and tool handles for safety.',
  },
  {
    id: 'rubber',
    name: 'Rubber',
    shortLabel: 'Rubber',
    categoryHint: 'Flexible dark elastomer strip',
    conducts: false,
    classification: 'insulator',
    currentLevel: 0,
    color: '#3c4654',
    stroke: '#78879c',
    textureStyle: 'matte',
    explanation:
      'Rubber holds its electrons tightly and resists current flow. Its flexibility makes it one of the most useful electrical insulators.',
    everydayUse: 'Used for insulated gloves, power cord jackets, and protective mats.',
  },
  {
    id: 'wood_stick',
    name: 'Dry Wooden Stick',
    shortLabel: 'Dry Wood',
    categoryHint: 'Dry natural wood dowel',
    conducts: false,
    classification: 'insulator',
    currentLevel: 0,
    color: '#a87c4f',
    stroke: '#d9b182',
    textureStyle: 'wood',
    explanation:
      'Dry wood has very few free charges and strongly resists electric current under normal circuit voltages (though wet wood can conduct because of dissolved minerals in water!).',
    everydayUse: 'Utility poles and dry wooden tool handles help isolate electrical lines.',
  },
  {
    id: 'glass',
    name: 'Glass',
    shortLabel: 'Glass',
    categoryHint: 'Clear rigid glass rod',
    conducts: false,
    classification: 'insulator',
    currentLevel: 0,
    color: '#6ec4d9',
    stroke: '#ccf7ff',
    textureStyle: 'crystal',
    explanation:
      'Glass has tightly bound electrons in its rigid structure, preventing sufficient electric current from flowing to light the bulb.',
    everydayUse: 'Used as high-voltage insulators on power line towers and bulb bases.',
  },
  {
    id: 'cloth_string',
    name: 'Dry Cloth String',
    shortLabel: 'Dry Cloth',
    categoryHint: 'Woven dry cotton cord',
    conducts: false,
    classification: 'insulator',
    currentLevel: 0,
    color: '#c9b79c',
    stroke: '#f0e4d0',
    textureStyle: 'woven',
    explanation:
      'Dry cloth fibers are non-metallic insulators that resist the movement of electric charges, keeping the circuit effectively open.',
    everydayUse: 'Dry fabric and fiber wraps are used as secondary insulating sleeves in vintage cables.',
  },
];

export interface RepairMaterialOption {
  id: string;
  name: string;
  conducts: boolean;
  flexibleInsulator: boolean;
  color: string;
  stroke: string;
  note: string;
}

export const REPAIR_MATERIAL_OPTIONS: RepairMaterialOption[] = [
  {
    id: 'copper_wire',
    name: 'Copper Wire',
    conducts: true,
    flexibleInsulator: false,
    color: '#d97b43',
    stroke: '#ffbe8a',
    note: 'Metal sample from lab shelves',
  },
  {
    id: 'aluminum_strip',
    name: 'Aluminum Strip',
    conducts: true,
    flexibleInsulator: false,
    color: '#b8cad9',
    stroke: '#eef7ff',
    note: 'Metal sample from lab shelves',
  },
  {
    id: 'rubber',
    name: 'Rubber Sleeve',
    conducts: false,
    flexibleInsulator: true,
    color: '#3c4654',
    stroke: '#8a99ad',
    note: 'Flexible elastomer sample',
  },
  {
    id: 'plastic_strip',
    name: 'Plastic Tubing',
    conducts: false,
    flexibleInsulator: true,
    color: '#2c7bb6',
    stroke: '#7cc6f7',
    note: 'Flexible polymer sample',
  },
  {
    id: 'glass',
    name: 'Glass Tube',
    conducts: false,
    flexibleInsulator: false,
    color: '#6ec4d9',
    stroke: '#ccf7ff',
    note: 'Rigid transparent sample',
  },
  {
    id: 'wood_stick',
    name: 'Dry Wood Rod',
    conducts: false,
    flexibleInsulator: false,
    color: '#a87c4f',
    stroke: '#d9b182',
    note: 'Rigid dry timber sample',
  },
];

export const MYSTERY_SAMPLES: MysterySample[] = [
  {
    id: 'mystery_brass',
    code: 'SAMPLE X-1',
    name: 'Unknown Gold-Tinted Key',
    appearance: 'Heavy, smooth, yellow-gold metallic key found in a mixed parts bin.',
    conducts: true,
    classification: 'conductor',
    currentLevel: 88,
    color: '#d4a942',
    stroke: '#ffe38f',
    revealName: 'Brass Key (Copper-Zinc Metal Alloy)',
    explainChoices: [
      {
        id: 'a',
        text: 'Sample X-1 is a conductor because when placed in the circuit gap, the bulb illuminated and current flowed through its mobile electrons.',
        correct: true,
        feedback:
          'Spot-on! Brass is a metal alloy of copper and zinc. Your test evidence—the illuminated bulb and strong ammeter reading—proves it conducts electric current.',
      },
      {
        id: 'b',
        text: 'Sample X-1 is an insulator because it is shaped like a key instead of a wire.',
        correct: false,
        feedback:
          'Shape does not decide conductivity—the material does! Look at your experimental result: did the bulb turn ON when Sample X-1 bridged the gap?',
      },
      {
        id: 'c',
        text: 'Sample X-1 created its own electricity without needing the battery.',
        correct: false,
        feedback:
          'Remember: a conductor does not generate electrical energy. The battery supplies voltage, and the conductor provides a low-resistance path for charges to flow.',
      },
    ],
  },
  {
    id: 'mystery_ceramic',
    code: 'SAMPLE X-2',
    name: 'Unknown Glazed White Tile',
    appearance: 'Hard, smooth, shiny white mineral shard from a broken lab tray.',
    conducts: false,
    classification: 'insulator',
    currentLevel: 0,
    color: '#d8e3ec',
    stroke: '#ffffff',
    revealName: 'Glazed Ceramic Tile',
    explainChoices: [
      {
        id: 'a',
        text: 'Sample X-2 is a conductor because its surface is shiny like metal.',
        correct: false,
        feedback:
          'Good thing we tested instead of relying only on appearance! Shiny does not always mean conductive—check your bulb and ammeter evidence.',
      },
      {
        id: 'b',
        text: 'Sample X-2 is an insulator because the bulb stayed off and no measurable current flowed, showing the material resists electric charge movement.',
        correct: true,
        feedback:
          'Excellent scientific reasoning! Ceramic has tightly bound electrons, which is why ceramic insulators are even used on high-voltage power poles!',
      },
      {
        id: 'c',
        text: 'Sample X-2 broke the battery so the circuit could never work again.',
        correct: false,
        feedback:
          'The battery is completely fine! An insulator simply blocks electric current from completing the loop across the gap.',
      },
    ],
  },
  {
    id: 'mystery_graphite',
    code: 'SAMPLE X-3',
    name: 'Unknown Dark Gray Rod',
    appearance: 'Matte dark-gray pencil-like core rod—not shiny like silver or copper.',
    conducts: true,
    classification: 'conductor',
    currentLevel: 72,
    color: '#525b66',
    stroke: '#9aa7b8',
    revealName: 'Graphite Rod (Conductive Carbon)',
    explainChoices: [
      {
        id: 'a',
        text: 'Sample X-3 must be an insulator because it looks dull and is not a shiny metal.',
        correct: false,
        feedback:
          'Aha! That’s why scientists rely on experimental evidence rather than guessing by looks! Look at what actually happened to the bulb and ammeter when you tested Sample X-3.',
      },
      {
        id: 'b',
        text: 'Sample X-3 is a conductor because the experimental test showed current flowing and the bulb lighting up—even though it is not a shiny metal.',
        correct: true,
        feedback:
          'Brilliant discovery! Graphite is a form of carbon with free-moving electrons between its layers. Testing gave you real evidence that even some non-metals can conduct electricity!',
      },
      {
        id: 'c',
        text: 'Sample X-3 is neither a conductor nor an insulator because the ammeter was slightly lower than copper.',
        correct: false,
        feedback:
          'Materials have different degrees of conductivity! Because Sample X-3 allowed enough current to illuminate the bulb clearly, it acts as a conductor under these test conditions.',
      },
    ],
  },
];
