import { PortraitKey } from '../ui/portraits';

export interface VocabEntry {
  id: string;
  term: string;
  definition: string;
  solTag: string;
}

export type ConceptDiagramType =
  | 'open_closed'
  | 'energy_transform'
  | 'conductors_insulators'
  | 'semiconductors_intro'
  | 'charge_imbalance'
  | 'attraction_repulsion'
  | 'neutral_polarization'
  | 'electrical_discharge'
  | 'magnetic_fields_poles'
  | 'magnetic_distance_strength'
  | 'magnetic_materials_concept'
  | 'magnetic_field_visualization'
  | 'current_magnetic_field'
  | 'electromagnet_strength'
  | 'electromagnetic_induction_concept'
  | 'electric_motors_concept'
  | 'electric_generators_concept'
  | 'motors_vs_generators';

export interface ConceptEntry {
  id: string;
  title: string;
  summary: string;
  keyPoints: string[];
  diagramType: ConceptDiagramType;
}

export interface DiscoveryEntry {
  id: string;
  title: string;
  text: string;
}

export interface MissionEntry {
  id: string;
  title: string;
  description: string;
}

export interface BadgeEntry {
  id: string;
  title: string;
  description: string;
  icon: string;
  portraitKey: PortraitKey;
}

export const VOCAB_ENTRIES: VocabEntry[] = [
  {
    id: 'electric_circuit',
    term: 'Electric Circuit',
    definition:
      'A complete, unbroken conducting pathway that allows electrical energy to flow from a voltage source, through a load (like a bulb), and back to the source.',
    solTag: 'SOL PS.9c',
  },
  {
    id: 'voltage_source',
    term: 'Voltage Source (Battery)',
    definition:
      'A device, such as a battery, that supplies electrical potential energy and pushes electric charges around a closed circuit.',
    solTag: 'SOL PS.9c',
  },
  {
    id: 'conductor',
    term: 'Electrical Conductor',
    definition:
      'A material (such as copper, aluminum, steel, or graphite) that allows electric charges to move through it easily because it contains mobile electrons.',
    solTag: 'SOL PS.9b & PS.9c',
  },
  {
    id: 'insulator',
    term: 'Electrical Insulator',
    definition:
      'A material (such as rubber, plastic, glass, ceramic, dry wood, or dry cloth) that strongly resists the movement of electric charge because its electrons are tightly bound.',
    solTag: 'SOL PS.9b',
  },
  {
    id: 'semiconductor',
    term: 'Semiconductor',
    definition:
      'A material (such as silicon) whose electrical conductivity lies between a conductor and an insulator—allowing electric charges to move under specific conditions like voltage, light, or heat.',
    solTag: 'SOL PS.9b',
  },
  {
    id: 'mobile_electrons',
    term: 'Mobile Electrons',
    definition:
      'Electrons in metals and other conductors that are not locked to a single atom, allowing electric current to flow easily when a voltage is applied.',
    solTag: 'SOL PS.9b',
  },
  {
    id: 'electrical_safety',
    term: 'Insulated Electrical Wire',
    definition:
      'A safe wire design combining a conductive metal core (to carry electric current) wrapped inside an insulating rubber or plastic jacket (to prevent shocks and short circuits).',
    solTag: 'SOL PS.9b',
  },
  {
    id: 'switch',
    term: 'Switch',
    definition:
      'A control device that opens (breaks) or closes (completes) a circuit to stop or start the flow of electrical current.',
    solTag: 'SOL PS.9c',
  },
  {
    id: 'open_circuit',
    term: 'Open Circuit',
    definition:
      'A circuit with a gap or break in the conducting pathway (such as an open switch or missing wire). Current cannot flow, so devices stay off.',
    solTag: 'SOL PS.9c',
  },
  {
    id: 'closed_circuit',
    term: 'Closed Circuit',
    definition:
      'An unbroken conducting loop connecting both terminals of the voltage source through the load. Current flows continuously.',
    solTag: 'SOL PS.9c',
  },
  {
    id: 'energy_transformation',
    term: 'Energy Transformation',
    definition:
      'The change of energy from one form to another. In a lit bulb, electrical energy is transformed into light (radiant) energy and thermal (heat) energy.',
    solTag: 'SOL PS.9c',
  },
  // Chapter 3: The Static Electricity Mystery (SOL PS.9a)
  {
    id: 'positive_negative_charges',
    term: 'Positive & Negative Charges',
    definition:
      'Two types of electric charge in matter. An object with more protons than electrons has a net positive (+) charge; an object with more electrons than protons has a net negative (−) charge.',
    solTag: 'SOL PS.9a',
  },
  {
    id: 'protons_electrons',
    term: 'Protons & Electrons',
    definition:
      'Protons carry a positive (+) charge and remain fixed inside the atomic nucleus. Electrons carry a negative (−) charge and can move or transfer between objects.',
    solTag: 'SOL PS.9a',
  },
  {
    id: 'electron_transfer',
    term: 'Electron Transfer (Friction)',
    definition:
      'When two suitable materials are rubbed together, electrons transfer from one material to the other—leaving one negatively charged and the other positively charged.',
    solTag: 'SOL PS.9a',
  },
  {
    id: 'static_electricity',
    term: 'Static Electricity',
    definition:
      'The buildup of an imbalance of electric charges on the surface of an object, caused by gaining or losing electrons.',
    solTag: 'SOL PS.9a',
  },
  {
    id: 'attraction_repulsion_vocab',
    term: 'Attraction & Repulsion',
    definition:
      'Electric forces act at a distance without direct contact: objects with like charges (+/+ or −/−) repel each other, while objects with opposite charges (+/−) attract each other.',
    solTag: 'SOL PS.9a',
  },
  {
    id: 'charge_redistribution',
    term: 'Charge Redistribution (Polarization)',
    definition:
      'When a charged object approaches a neutral object, electrons in the neutral object shift slightly—creating an oppositely charged near side that causes attraction.',
    solTag: 'SOL PS.9a',
  },
  {
    id: 'electrical_discharge',
    term: 'Electrical Discharge',
    definition:
      'The rapid movement of accumulated static charge between objects or regions—such as a spark on a metal doorknob, a lab sensor arc, or lightning during a storm.',
    solTag: 'SOL PS.9a',
  },
  // Chapter 4: The Magnetic Mystery (SOL PS.9d)
  {
    id: 'magnetic_field',
    term: 'Magnetic Field',
    definition:
      'The invisible region of space around a magnet where magnetic forces can attract or repel other magnets and magnetic materials without direct contact.',
    solTag: 'SOL PS.9d',
  },
  {
    id: 'magnetic_poles',
    term: 'North & South Magnetic Poles',
    definition:
      'The two opposite ends of every magnet where magnetic forces are strongest. Every magnet has both a North (N) pole and a South (S) pole.',
    solTag: 'SOL PS.9d',
  },
  {
    id: 'magnetic_attraction',
    term: 'Magnetic Attraction',
    definition:
      'The pulling force between opposite magnetic poles (North ↔ South) or between a magnet and a ferromagnetic material such as iron.',
    solTag: 'SOL PS.9d',
  },
  {
    id: 'magnetic_repulsion',
    term: 'Magnetic Repulsion',
    definition:
      'The pushing force between like magnetic poles (North ↔ North or South ↔ South) that pushes two magnets apart without touching.',
    solTag: 'SOL PS.9d',
  },
  {
    id: 'magnetic_distance',
    term: 'Magnetic Field Strength & Distance',
    definition:
      'Magnetic forces grow much stronger as the distance between magnets decreases and weaken rapidly as magnets move farther apart.',
    solTag: 'SOL PS.9d',
  },
  {
    id: 'magnetic_materials',
    term: 'Magnetic Materials',
    definition:
      'Certain materials—especially iron, nickel, cobalt, and ordinary iron-based magnetic steel—are attracted to magnets. Not all metals are magnetic (copper and aluminum are not!).',
    solTag: 'SOL PS.9d',
  },
  {
    id: 'ferromagnetic_metals',
    term: 'Ferromagnetic Metals',
    definition:
      'Metals such as iron, nickel, and cobalt whose internal magnetic domains align inside a magnetic field, producing strong magnetic attraction.',
    solTag: 'SOL PS.9d',
  },
  {
    id: 'magnetic_field_lines',
    term: 'Magnetic Field Lines (Visual Model)',
    definition:
      'Curved lines with arrows used as a visual model to represent an invisible magnetic field—pointing out of North toward South, spaced closest where the field is strongest. Field lines are models, not physical objects.',
    solTag: 'SOL PS.9d',
  },
  {
    id: 'compass_model',
    term: 'Magnetic Compass Investigation',
    definition:
      'A compass contains a tiny magnetized needle free to spin, allowing scientists to detect and map the local direction of an invisible magnetic field.',
    solTag: 'SOL PS.9d & PS.1',
  },
];

export const CONCEPT_ENTRIES: ConceptEntry[] = [
  {
    id: 'complete_pathway',
    title: 'Open vs. Closed Circuits',
    summary:
      'Electrical energy can only transfer through a circuit when there is an unbroken conducting loop connecting both terminals (+ and −) of the voltage source.',
    keyPoints: [
      'A CLOSED switch bridges the gap, creating a complete conducting pathway so current flows.',
      'An OPEN switch creates an air gap that breaks the pathway, stopping current everywhere in the loop.',
      'Both terminals of the battery AND both terminals of the bulb must be connected in the loop.',
    ],
    diagramType: 'open_closed',
  },
  {
    id: 'energy_transfer',
    title: 'Energy Transfer & Transformation',
    summary:
      'An electric circuit transfers electrical energy from a voltage source to a device (load), where it transforms into other useful forms of energy.',
    keyPoints: [
      'Inside a battery, stored chemical energy transforms into electrical energy.',
      'Conducting wires transfer that electrical energy to the light bulb.',
      'The light bulb transforms electrical energy into light (radiant) energy and thermal (heat) energy.',
    ],
    diagramType: 'energy_transform',
  },
  {
    id: 'conductors_insulators',
    title: 'Conductors, Insulators & Electrical Safety (SOL PS.9b)',
    summary:
      'Materials have different conductive properties. Conductors allow electric current to flow easily via mobile electrons, while insulators strongly resist charge flow.',
    keyPoints: [
      'Metals like copper, aluminum, steel, and brass are good conductors—used inside electrical wires and circuit contacts.',
      'Non-metals like rubber, plastic, glass, ceramic, dry wood, and dry cloth are insulators—used for protective wire coatings and tool handles.',
      'Real electrical cords pair a metal conductor core with a flexible insulating rubber or plastic jacket for safety.',
    ],
    diagramType: 'conductors_insulators',
  },
  {
    id: 'semiconductors_intro',
    title: 'Introduction to Semiconductors (SOL PS.9b)',
    summary:
      'Semiconductors such as silicon allow electric charges to move only under certain conditions, making modern electronics and computers possible.',
    keyPoints: [
      'Under normal conditions without a control signal, a semiconductor resists current like an insulator.',
      'When triggered by a control voltage, light, or temperature change, it allows electric charges to flow.',
      'Semiconductors are the foundation of microchips, transistors, LEDs, and solar cells.',
    ],
    diagramType: 'semiconductors_intro',
  },
  {
    id: 'charge_imbalance',
    title: 'Static Electricity & Electron Transfer (SOL PS.9a)',
    summary:
      'Static electricity happens when an object develops an imbalance of electric charges. Protons stay fixed in atomic nuclei while electrons transfer between materials through friction.',
    keyPoints: [
      'Neutral objects have equal numbers of positive protons (+) and negative electrons (−).',
      'Protons NEVER move between objects during rubbing—only negative electrons transfer.',
      'Gaining extra electrons creates a net negative (−) charge; losing electrons leaves a net positive (+) charge.',
    ],
    diagramType: 'charge_imbalance',
  },
  {
    id: 'neutral_polarization',
    title: 'Neutral Objects & Charge Redistribution (SOL PS.9a)',
    summary:
      'A charged object can attract a neutral object like paper scraps by causing charges inside the neutral object to shift slightly.',
    keyPoints: [
      'Bringing a negatively charged balloon near neutral paper pushes the paper’s electrons slightly away.',
      'The side of the paper closest to the balloon becomes slightly positive (+), while the paper stays neutral overall.',
      'Because the positive near edge is closer to the negative balloon, attraction wins and the paper lifts!',
    ],
    diagramType: 'neutral_polarization',
  },
  {
    id: 'attraction_repulsion',
    title: 'Attraction, Repulsion & Non-Contact Forces (SOL PS.9a)',
    summary:
      'Charged objects exert electric forces across empty space without touching. Like charges repel and opposite charges attract.',
    keyPoints: [
      'Two negative (− / −) or two positive (+ / +) objects push apart (repel).',
      'A positive (+) and a negative (−) object pull together (attract).',
      'Repulsion is definitive proof of like net charges, whereas attraction can happen between opposite charges OR a charged object and a neutral object.',
    ],
    diagramType: 'attraction_repulsion',
  },
  {
    id: 'electrical_discharge',
    title: 'Static Buildup & Electrical Discharge (SOL PS.9a)',
    summary:
      'When enough static charge accumulates, it can suddenly jump between objects or regions as an electrical discharge—from tiny doorknob sparks to massive lightning bolts.',
    keyPoints: [
      'Walking across carpet transfers electrons to your body; touching a metal doorknob lets charge discharge as a tiny spark.',
      'Lightning is a large-scale electrical discharge between differently charged regions in storm clouds or between clouds and Earth.',
      'Connecting a grounded conducting path safely dissipates excess static charge before it can damage sensitive lab sensors.',
    ],
    diagramType: 'electrical_discharge',
  },
  // Chapter 4 Concepts (SOL PS.9d)
  {
    id: 'magnetic_fields_poles',
    title: 'Magnetic Fields, Poles, Attraction & Repulsion (SOL PS.9d)',
    summary:
      'Every magnet has a North (N) and South (S) pole and produces an invisible magnetic field that exerts non-contact forces across space.',
    keyPoints: [
      'Opposite magnetic poles (North ↔ South) attract and pull toward each other.',
      'Like magnetic poles (North ↔ North or South ↔ South) repel and push apart.',
      'Magnetic forces act at a distance without objects needing to touch.',
    ],
    diagramType: 'magnetic_fields_poles',
  },
  {
    id: 'magnetic_distance_strength',
    title: 'Magnetic Field Strength & Distance (SOL PS.9d)',
    summary:
      'The strength of a magnetic force depends strongly on how close two magnets are and how powerful the magnets are.',
    keyPoints: [
      'Moving two magnets closer together sharply increases attraction or repulsion.',
      'Moving magnets farther apart weakens the magnetic force rapidly.',
      'Magnetic force is strongest right near the North and South poles of a magnet.',
    ],
    diagramType: 'magnetic_distance_strength',
  },
  {
    id: 'magnetic_materials_concept',
    title: 'Magnetic vs. Non-Magnetic Materials (SOL PS.9d)',
    summary:
      'Only certain materials—especially iron, nickel, cobalt, and ordinary iron-based magnetic steel—are attracted to magnets. Not all metals are magnetic!',
    keyPoints: [
      'Ferromagnetic materials (iron, nickel, cobalt, ordinary magnetic steel) are strongly attracted to magnets.',
      'Copper and aluminum are true metals and good electrical conductors, yet they are NOT magnetic.',
      'Non-metals like plastic, wood, and glass are not attracted to magnets.',
    ],
    diagramType: 'magnetic_materials_concept',
  },
  {
    id: 'magnetic_field_visualization',
    title: 'Investigating Invisible Fields with Compasses & Models (SOL PS.9d)',
    summary:
      'Although magnetic fields are invisible, a compass needle aligns with the local field direction so scientists can map and model field patterns.',
    keyPoints: [
      'A compass needle is a tiny magnet that rotates to align with the surrounding magnetic field.',
      'Magnetic field lines point out of the North pole and curve around into the South pole.',
      'Field lines are visual models of an invisible field—not physical wires or strings.',
    ],
    diagramType: 'magnetic_field_visualization',
  },
  // Chapter 5 Concepts (SOL PS.9e & PS.1)
  {
    id: 'current_magnetic_field',
    title: 'Electric Current Produces a Magnetic Field (SOL PS.9e)',
    summary:
      'Whenever an electric current flows through a conducting wire, it generates a magnetic field around the wire that can deflect a nearby compass needle.',
    keyPoints: [
      'Opening the switch stops current and turns the wire’s magnetic field off; closing it restores the field.',
      'Reversing the direction of electric current reverses the direction of the magnetic field and flips compass deflection.',
      'Electric current and magnetism are closely linked phenomena.',
    ],
    diagramType: 'current_magnetic_field',
  },
  {
    id: 'electromagnet_strength',
    title: 'Electromagnets & Controlled Strength Factors (SOL PS.9e & PS.1)',
    summary:
      'An electromagnet can be switched on and off, and its magnetic strength can be engineered by changing wire turns, electric current, or core material.',
    keyPoints: [
      'Increasing the number of copper wire turns around the core increases magnetic strength.',
      'Increasing the electric current through the coil increases magnetic strength.',
      'Adding a ferromagnetic iron core dramatically strengthens the electromagnet compared to an air core.',
    ],
    diagramType: 'electromagnet_strength',
  },
  {
    id: 'electromagnetic_induction_concept',
    title: 'Electromagnetic Induction — Changing Fields Induce Current (SOL PS.9e)',
    summary:
      'A changing magnetic field passing through a conductor induces an electric current in the conductor.',
    keyPoints: [
      'Moving a magnet toward or away from a wire coil induces an electric current measured by a galvanometer.',
      'A stationary magnet held still near or inside a stationary coil induces ZERO continuous current.',
      'Moving the magnet faster induces a larger current; reversing pole orientation or motion direction reverses current direction.',
    ],
    diagramType: 'electromagnetic_induction_concept',
  },
  // Chapter 6 Concepts (SOL PS.9f, PS.9e, PS.5)
  {
    id: 'electric_motors_concept',
    title: 'Electric Motors: Electrical → Mechanical Energy (SOL PS.9f)',
    summary:
      'Electric motors use the interaction between electric current and magnetic fields to transform electrical energy into mechanical rotation.',
    keyPoints: [
      'Connecting a power source sends current through the motor’s coil inside a magnetic field, creating rotational force.',
      'Increasing electrical input increases motor speed; disconnecting power stops rotation.',
      'Real-world examples include fans, blenders, washing machines, and electric vehicles.',
    ],
    diagramType: 'electric_motors_concept',
  },
  {
    id: 'electric_generators_concept',
    title: 'Electrical Generators: Mechanical → Electrical Energy (SOL PS.9f)',
    summary:
      'Electrical generators use electromagnetic induction to transform mechanical rotation into electrical energy.',
    keyPoints: [
      'Turning a generator crank or turbine spins a coil inside a magnetic field, inducing electric current.',
      'Faster mechanical rotation produces greater electrical output; stopping rotation drops output to zero.',
      'Energy transformation chain: Mechanical Energy → Electrical Energy → Light & Thermal Energy (in a bulb).',
    ],
    diagramType: 'electric_generators_concept',
  },
  {
    id: 'motors_vs_generators',
    title: 'Comparing Motors & Generators in Real Technologies (SOL PS.9f & PS.5)',
    summary:
      'Both electric motors and electrical generators rely on electricity and magnetism, yet they perform opposite energy transformations.',
    keyPoints: [
      'Electric Motor: Electrical Energy IN → Mechanical Energy OUT (fans, blenders, EVs, pumps).',
      'Electrical Generator: Mechanical Energy IN → Electrical Energy OUT (wind turbines, hydroelectric dams, bicycle dynamos).',
      'Engineers trace energy inputs and outputs as evidence to classify and troubleshoot energy systems.',
    ],
    diagramType: 'motors_vs_generators',
  },
];

export const DISCOVERY_ENTRIES: DiscoveryEntry[] = [
  {
    id: 'disc_demo_switch',
    title: 'Switch Control Observation',
    text: 'Opening the switch creates a gap in the conducting pathway and immediately stops current flow. Closing the switch completes the loop and illuminates the bulb.',
  },
  {
    id: 'disc_guided_loop',
    title: 'Two-Way Return Pathway',
    text: 'Connecting only one wire from the battery to a bulb is not enough—charges need a complete return path back to the opposite battery terminal.',
  },
  {
    id: 'disc_independent_build',
    title: 'Independent Circuit Construction',
    text: 'Placing a battery, switch, bulb, and conducting wires into a single unbroken loop lets a switch safely control when electrical energy reaches the bulb.',
  },
  {
    id: 'disc_lab_repair',
    title: 'Troubleshooting a Real Fault',
    text: 'Inspecting, predicting, replacing a damaged non-conducting segment, and closing the breaker switch restored the lab’s complete conducting pathway.',
  },
  {
    id: 'disc_conductor_demo',
    title: 'Conductors vs. Insulators Demonstration',
    text: 'A copper bar bridged the circuit gap and lit the bulb thanks to mobile electrons, whereas a dry plastic strip prevented current from flowing.',
  },
  {
    id: 'disc_conductivity_pattern',
    title: 'Conductivity Pattern Identified',
    text: 'Testing 8 materials revealed that metallic samples (copper, steel paper clip, aluminum) conducted electricity while plastic, rubber, dry wood, glass, and dry cloth acted as insulators.',
  },
  {
    id: 'disc_wire_repair',
    title: 'Safe Insulated Cable Engineering',
    text: 'Restoring the Materials Lab power connection required pairing a conductive metal inner core with a flexible insulating outer jacket to carry current safely.',
  },
  {
    id: 'disc_mystery_samples',
    title: 'Evidence-Based Mystery Investigation',
    text: 'Using Predict → Test → Observe → Classify → Explain proved that brass and graphite conduct electricity while glazed ceramic insulates—showing why experimental evidence beats guessing by appearance!',
  },
  // Chapter 3 Discoveries
  {
    id: 'disc_charge_model',
    title: 'Protons Stay Fixed; Electrons Transfer',
    text: 'Using Dr. Brooks’s atomic charge model showed that protons remain locked inside atomic nuclei while transferring electrons creates net positive (+) or negative (−) charge imbalances.',
  },
  {
    id: 'disc_balloon_experiment',
    title: 'Balloon Friction & Paper Polarization',
    text: 'Rubbing a rubber balloon with wool transferred electrons onto the balloon, giving it a net negative charge. Bringing it near neutral paper redistributed charges in the paper and pulled the scraps upward.',
  },
  {
    id: 'disc_electrostatic_forces',
    title: 'Like Repel, Opposites Attract at a Distance',
    text: 'Testing suspended charged objects proved that −/− and +/+ repel while +/− attract—and that electric forces act across space without direct contact.',
  },
  {
    id: 'disc_static_discharge',
    title: 'Safe Grounding Stops Static Discharge',
    text: 'Accumulated static charge on the sensor housing discharged as damaging sparks. Connecting a grounded conducting discharge strap safely drained the excess charge.',
  },
  {
    id: 'disc_electrostatic_challenge',
    title: 'Distinguishing Charged vs. Neutral Objects',
    text: 'Because a charged rod attracts BOTH oppositely charged AND neutral objects, proving an unknown sphere’s charge required testing with both reference rods and using repulsion as decisive evidence.',
  },
  // Chapter 4 Discoveries
  {
    id: 'disc_magnetic_noncontact',
    title: 'Magnetic Forces Act at a Distance',
    text: 'Sliding Magnet A near Magnet B on the air track proved magnets pull or push each other across empty space without touching, depending on pole orientation.',
  },
  {
    id: 'disc_magnetic_poles_distance',
    title: 'Pole Orientation & Distance Evidence',
    text: 'Predicting and testing five arrangements confirmed that opposite poles (N–S) attract, like poles (N–N, S–S) repel, and magnetic force grows much stronger as distance decreases.',
  },
  {
    id: 'disc_magnetic_materials_pattern',
    title: 'Not All Metals Are Magnetic!',
    text: 'Testing 9 samples proved iron, nickel, cobalt, and iron-based magnetic steel are attracted to magnets—while copper, aluminum, plastic, wood, and glass are not.',
  },
  {
    id: 'disc_compass_field_map',
    title: 'Compass & Field-Line Mapping',
    text: 'Moving a compass around a bar magnet revealed the shape and direction of its invisible magnetic field (out of North, into South), visualized clearly by field-line models.',
  },
  {
    id: 'disc_magnetic_transport_repair',
    title: 'Magnetic Transport System Restored',
    text: 'Applying attraction, like-pole repulsion, and a ferromagnetic iron carrier tray for a non-magnetic aluminum case moved all three containers safely into storage!',
  },
  // Chapter 5 Discoveries
  {
    id: 'disc_em_oersted',
    title: 'Current Deflects a Compass Needle',
    text: 'Closing the wire circuit deflected the compass needle, and reversing the battery reversed the deflection—proving electric current produces a directional magnetic field.',
  },
  {
    id: 'disc_em_build',
    title: 'Switchable Electromagnet Built',
    text: 'Wrapping insulated copper wire around an iron core and closing the switch lifted steel paper clips; opening the switch dropped them, and adding more wire turns lifted even more!',
  },
  {
    id: 'disc_em_investigate',
    title: 'Controlled Electromagnet Strength Data',
    text: 'Changing one variable at a time across repeated trials proved that more wire turns, higher electric current, and an iron core all increase electromagnet lifting strength.',
  },
  {
    id: 'disc_em_induction',
    title: 'Changing Magnetic Fields Induce Current',
    text: 'Moving a bar magnet into or out of a wire coil induced electric current (faster motion = higher current; reversed pole = reversed current), while a stationary magnet induced zero current.',
  },
  {
    id: 'disc_em_lift',
    title: 'Overhead Magnetic Lift Restored',
    text: 'Repairing the power lead, inserting an iron core, tuning coil turns and current, and switching the electromagnet ON to lift and OFF to release moved the 120 kg container safely.',
  },
  // Chapter 6 Discoveries
  {
    id: 'disc_energy_motor',
    title: 'Electric Motor Energy Transformation',
    text: 'Powering the motor transformed electrical energy into mechanical rotation through current-magnetic field interactions; higher electrical input spun the shaft faster.',
  },
  {
    id: 'disc_energy_generator',
    title: 'Hand-Cranked Generator Induction',
    text: 'Cranking the generator transformed mechanical energy into electrical energy (lighting the bulb with light and thermal energy); faster cranking raised output and stopping dropped it to zero.',
  },
  {
    id: 'disc_energy_classify',
    title: 'Real-World Motors vs. Generators',
    text: 'Testing six machines showed that fans, blenders, and EVs are electric motors (Electrical → Mechanical), while wind turbines, hydroelectric turbines, and dynamos are generators (Mechanical → Electrical).',
  },
  {
    id: 'disc_energy_station',
    title: 'Main Power Station Generator Online',
    text: 'Repairing the output bus, spinning the turbine drive, and monitoring voltage restored the main generator—powering laboratory lights and electric motors across the center.',
  },
  // Final Mission Discovery
  {
    id: 'disc_nexus_restoration',
    title: 'Nexus Restoration Protocol Complete',
    text: 'Applied all six Electricity & Magnetism standards (SOL PS.9a–f) to unfamiliar engineering challenges, restoring full power across Nexus Research Institute!',
  },
];

export const MISSION_ENTRIES: MissionEntry[] = [
  {
    id: 'mission_1',
    title: 'Mission 1: Restore the Electrical Systems Lab',
    description:
      'Investigate the blackout at Nexus Research Institute, master simple electric circuits (SOL PS.9c), and repair the laboratory lighting panel.',
  },
  {
    id: 'mission_2',
    title: 'Mission 2: Solve the Materials Mystery',
    description:
      'Help Dr. Elias Reed investigate conductors, insulators, and semiconductors (SOL PS.9b), repair the damaged power cable safely, and classify mystery samples.',
  },
  {
    id: 'mission_3',
    title: 'Mission 3: Solve the Static Electricity Mystery',
    description:
      'Join Dr. Amara Brooks in the Electrostatics Research Lab to investigate electron transfer, charge redistribution, attraction/repulsion, and safe electrical discharge (SOL PS.9a).',
  },
  {
    id: 'mission_4',
    title: 'Mission 4: Solve the Magnetic Mystery',
    description:
      'Join Dr. Mateo Rivera in the Magnetic Research Center to investigate magnetic fields, poles, attraction/repulsion, magnetic materials, compass mapping, and restore the magnetic transport system (SOL PS.9d).',
  },
  {
    id: 'mission_5',
    title: 'Mission 5: The Electromagnetic Discovery',
    description:
      'Join Dr. Samira Patel in the Electromagnetic Research Lab to investigate current-generated magnetic fields, build and test electromagnets, explore electromagnetic induction, and restore the magnetic lifting crane (SOL PS.9e & PS.1).',
  },
  {
    id: 'mission_6',
    title: 'Mission 6: The Energy Machines',
    description:
      'Join Dr. Jordan Ellis in the Energy Systems Engineering Center to investigate electric motors and electrical generators, analyze real-world energy machines, and bring the main power station generator online (SOL PS.9f & PS.5).',
  },
  {
    id: 'mission_final',
    title: 'Final Mission: The Nexus Restoration Protocol',
    description:
      'Apply all Electricity & Magnetism concepts (SOL PS.9a–f) to six unfamiliar cumulative engineering challenges and restore full power to Nexus Research Institute!',
  },
];

export const BADGE_ENTRIES: BadgeEntry[] = [
  {
    id: 'circuit_explorer',
    title: 'Circuit Explorer',
    description:
      'Awarded for mastering simple electric circuits, switches, and energy transformation (SOL PS.9c & PS.1) and restoring power to the Electrical Systems Laboratory.',
    icon: 'assets/sprites/badge_circuit_explorer.png',
    portraitKey: 'badge_circuit_explorer',
  },
  {
    id: 'materials_investigator',
    title: 'Materials Investigator',
    description:
      'Awarded for investigating conductive and insulating properties (SOL PS.9b & PS.1), engineering a safe insulated repair, and classifying unknown materials using experimental evidence.',
    icon: 'assets/sprites/badge_materials_investigator.png',
    portraitKey: 'badge_materials_investigator',
  },
  {
    id: 'electrostatics_investigator',
    title: 'Electrostatics Investigator',
    description:
      'Awarded for mastering static electricity, electron transfer, attraction & repulsion, charge redistribution, and safe electrical discharge (SOL PS.9a & PS.1).',
    icon: 'assets/sprites/badge_electrostatics_investigator.png',
    portraitKey: 'badge_electrostatics_investigator',
  },
  {
    id: 'magnetic_investigator',
    title: 'Magnetic Field Investigator',
    description:
      'Awarded for mastering magnetic fields, poles, attraction & repulsion, ferromagnetic vs. non-magnetic materials, compass investigations, and restoring the Magnetic Transport System (SOL PS.9d & PS.1).',
    icon: 'assets/sprites/badge_magnetic_investigator.png',
    portraitKey: 'badge_magnetic_investigator',
  },
  {
    id: 'electromagnetic_engineer',
    title: 'Electromagnetic Engineer',
    description:
      'Awarded for mastering electromagnetism, controlled electromagnet investigations, electromagnetic induction, and restoring the Magnetic Lifting Crane (SOL PS.9e & PS.1).',
    icon: 'assets/sprites/badge_electromagnetic_engineer.png',
    portraitKey: 'badge_electromagnetic_engineer',
  },
  {
    id: 'energy_systems_engineer',
    title: 'Energy Systems Engineer',
    description:
      'Awarded for mastering electric motors, electrical generators, energy transformations, and restoring Nexus Research Institute’s Main Power Station Generator (SOL PS.9f, PS.5 & PS.1).',
    icon: 'assets/sprites/badge_energy_systems_engineer.png',
    portraitKey: 'badge_energy_systems_engineer',
  },
  {
    id: 'nexus_master_scientist',
    title: 'Nexus Master Scientist',
    description:
      'Highest honor of Nexus Research Institute! Awarded for completing The Nexus Restoration Protocol and mastering all Virginia Grade 8 Electricity & Magnetism standards (SOL PS.9a–f & PS.1).',
    icon: 'assets/sprites/badge_nexus_master_scientist.png',
    portraitKey: 'badge_nexus_master_scientist',
  },
];

export function renderConceptDiagramSvg(type: ConceptDiagramType): string {
  if (type === 'open_closed') {
    return `
      <svg viewBox="0 0 540 165" class="circuit-svg" role="img" aria-label="Comparison diagram of an open circuit and a closed circuit">
        <rect x="8" y="8" width="252" height="148" rx="8" fill="#091b2f" stroke="#ffb742" stroke-width="1.5"/>
        <text x="134" y="28" fill="#ffd27d" font-size="13" font-weight="700" text-anchor="middle">OPEN CIRCUIT (GAP — BULB OFF)</text>
        <path d="M46 58 H110 M155 58 H222 V128 H46 V58" fill="none" stroke="#6284a3" stroke-width="4" stroke-linecap="round"/>
        <circle cx="110" cy="58" r="5" fill="#ffb742"/>
        <circle cx="155" cy="58" r="5" fill="#ffb742"/>
        <line x1="110" y1="58" x2="148" y2="38" stroke="#ffb742" stroke-width="4" stroke-linecap="round"/>
        <text x="132" y="80" fill="#ffb742" font-size="11" font-weight="700" text-anchor="middle">OPEN GAP</text>
        <rect x="30" y="76" width="32" height="34" rx="4" fill="#173d61" stroke="#38e0f5" stroke-width="2"/>
        <text x="46" y="90" fill="#38e0f5" font-size="11" font-weight="700" text-anchor="middle">+</text>
        <text x="46" y="104" fill="#9ebbd4" font-size="11" font-weight="700" text-anchor="middle">−</text>
        <circle cx="222" cy="93" r="15" fill="#1b3047" stroke="#6284a3" stroke-width="2"/>
        <text x="222" y="97" fill="#9ebbd4" font-size="10" font-weight="700" text-anchor="middle">OFF</text>
        <text x="134" y="146" fill="#9ebbd4" font-size="11" text-anchor="middle">No complete path → Current stops</text>

        <rect x="280" y="8" width="252" height="148" rx="8" fill="#091b2f" stroke="#42e89d" stroke-width="1.5"/>
        <text x="406" y="28" fill="#42e89d" font-size="13" font-weight="700" text-anchor="middle">CLOSED CIRCUIT (LOOP — BULB ON)</text>
        <path d="M318 58 H494 V128 H318 V58" fill="none" stroke="#38e0f5" stroke-width="4" stroke-linecap="round"/>
        <path d="M318 58 H494 V128 H318 V58" fill="none" stroke="#ffd27d" stroke-width="2.5" class="current-flow-line"/>
        <circle cx="382" cy="58" r="5" fill="#42e89d"/>
        <circle cx="427" cy="58" r="5" fill="#42e89d"/>
        <line x1="382" y1="58" x2="427" y2="58" stroke="#42e89d" stroke-width="5" stroke-linecap="round"/>
        <text x="404" y="80" fill="#42e89d" font-size="11" font-weight="700" text-anchor="middle">CLOSED</text>
        <rect x="302" y="76" width="32" height="34" rx="4" fill="#173d61" stroke="#38e0f5" stroke-width="2"/>
        <text x="318" y="90" fill="#38e0f5" font-size="11" font-weight="700" text-anchor="middle">+</text>
        <text x="318" y="104" fill="#9ebbd4" font-size="11" font-weight="700" text-anchor="middle">−</text>
        <circle cx="494" cy="93" r="18" fill="rgba(255,210,125,0.28)"/>
        <circle cx="494" cy="93" r="14" fill="#ffb742" stroke="#fff6d6" stroke-width="2"/>
        <text x="494" y="97" fill="#091826" font-size="10" font-weight="700" text-anchor="middle">ON</text>
        <text x="406" y="146" fill="#9ceeff" font-size="11" text-anchor="middle">Complete loop → Current flows!</text>
      </svg>
    `;
  }

  if (type === 'conductors_insulators') {
    return `
      <svg viewBox="0 0 540 150" class="circuit-svg" role="img" aria-label="Diagram comparing copper conductor with mobile electrons and rubber insulator with bound electrons">
        <rect x="8" y="8" width="252" height="134" rx="8" fill="#091b2f" stroke="#42e89d" stroke-width="1.5"/>
        <text x="134" y="28" fill="#42e89d" font-size="12.5" font-weight="700" text-anchor="middle">CONDUCTOR (e.g. COPPER)</text>
        <rect x="30" y="44" width="208" height="44" rx="8" fill="#a8562a" stroke="#ffbe8a" stroke-width="2"/>
        <line x1="38" y1="66" x2="230" y2="66" stroke="#38e0f5" stroke-width="4" class="current-flow-line"/>
        <text x="134" y="108" fill="#9ceeff" font-size="11" text-anchor="middle">Mobile electrons move freely</text>
        <text x="134" y="126" fill="#cde5f7" font-size="10.5" text-anchor="middle">Used inside electrical wire cores</text>

        <rect x="280" y="8" width="252" height="134" rx="8" fill="#091b2f" stroke="#ffb742" stroke-width="1.5"/>
        <text x="406" y="28" fill="#ffd27d" font-size="12.5" font-weight="700" text-anchor="middle">INSULATOR (e.g. RUBBER / PLASTIC)</text>
        <rect x="302" y="44" width="208" height="44" rx="8" fill="#2c3e50" stroke="#7cc6f7" stroke-width="2"/>
        <circle cx="342" cy="66" r="8" fill="#1b4d78" stroke="#7cc6f7" stroke-width="1.5"/>
        <circle cx="406" cy="66" r="8" fill="#1b4d78" stroke="#7cc6f7" stroke-width="1.5"/>
        <circle cx="470" cy="66" r="8" fill="#1b4d78" stroke="#7cc6f7" stroke-width="1.5"/>
        <text x="406" y="108" fill="#ffd27d" font-size="11" text-anchor="middle">Tightly bound electrons block current</text>
        <text x="406" y="126" fill="#cde5f7" font-size="10.5" text-anchor="middle">Used for safe outer wire coatings</text>
      </svg>
    `;
  }

  if (type === 'semiconductors_intro') {
    return `
      <svg viewBox="0 0 540 120" class="circuit-svg" role="img" aria-label="Diagram showing a silicon semiconductor switching between insulating and conducting">
        <rect x="8" y="10" width="524" height="100" rx="8" fill="#091b2f" stroke="#38e0f5" stroke-width="1.5"/>
        <text x="270" y="32" fill="#38e0f5" font-size="12.5" font-weight="700" text-anchor="middle">SEMICONDUCTOR (SILICON) — CONTROLLED CONDUCTIVITY</text>
        <rect x="30" y="46" width="145" height="48" rx="6" fill="#142d47" stroke="#ffb742" stroke-width="1.5"/>
        <text x="102" y="67" fill="#ffd27d" font-size="11" font-weight="700" text-anchor="middle">NO SIGNAL</text>
        <text x="102" y="83" fill="#cde5f7" font-size="10.5" text-anchor="middle">Acts like Insulator</text>

        <line x1="184" y1="70" x2="220" y2="70" stroke="#38e0f5" stroke-width="3"/>
        <polygon points="220,64 232,70 220,76" fill="#38e0f5"/>

        <rect x="236" y="46" width="110" height="48" rx="6" fill="#183d5e" stroke="#38e0f5" stroke-width="1.5"/>
        <text x="291" y="67" fill="#ffffff" font-size="11" font-weight="700" text-anchor="middle">CONTROL INPUT</text>
        <text x="291" y="83" fill="#9ceeff" font-size="10" text-anchor="middle">Voltage / Light / Heat</text>

        <line x1="352" y1="70" x2="388" y2="70" stroke="#42e89d" stroke-width="3"/>
        <polygon points="388,64 400,70 388,76" fill="#42e89d"/>

        <rect x="404" y="46" width="110" height="48" rx="6" fill="#123a32" stroke="#42e89d" stroke-width="1.5"/>
        <text x="459" y="67" fill="#42e89d" font-size="11" font-weight="700" text-anchor="middle">CONDUCTS!</text>
        <text x="459" y="83" fill="#ecfff6" font-size="10" text-anchor="middle">Powers Electronics</text>
      </svg>
    `;
  }

  if (type === 'charge_imbalance') {
    return `
      <svg viewBox="0 0 540 135" class="circuit-svg" role="img" aria-label="Electron transfer by friction between wool cloth and rubber balloon">
        <rect x="8" y="8" width="524" height="119" rx="8" fill="#091b2f" stroke="#c084fc" stroke-width="1.5"/>
        <text x="270" y="28" fill="#d8b4fe" font-size="12.5" font-weight="700" text-anchor="middle">ELECTRON TRANSFER BY FRICTION (PROTONS STAY FIXED)</text>
        <rect x="30" y="42" width="160" height="66" rx="8" fill="#2c1d3d" stroke="#ffb742" stroke-width="1.5"/>
        <text x="110" y="61" fill="#ffd27d" font-size="11.5" font-weight="700" text-anchor="middle">WOOL CLOTH (+)</text>
        <text x="110" y="80" fill="#eef7ff" font-size="11" text-anchor="middle">Loses electrons (−)</text>
        <text x="110" y="96" fill="#ffd27d" font-size="10.5" text-anchor="middle">Net Positive Charge</text>

        <line x1="200" y1="75" x2="328" y2="75" stroke="#38e0f5" stroke-width="3.5" class="current-flow-line"/>
        <polygon points="328,68 342,75 328,82" fill="#38e0f5"/>
        <circle cx="268" cy="58" r="11" fill="#133d61" stroke="#38e0f5" stroke-width="2"/>
        <text x="268" y="62" fill="#9ceeff" font-size="14" font-weight="700" text-anchor="middle">−</text>
        <text x="268" y="96" fill="#9ceeff" font-size="10.5" font-weight="700" text-anchor="middle">Electrons transfer</text>

        <rect x="350" y="42" width="160" height="66" rx="8" fill="#132c4a" stroke="#38e0f5" stroke-width="1.5"/>
        <text x="430" y="61" fill="#38e0f5" font-size="11.5" font-weight="700" text-anchor="middle">RUBBER BALLOON (−)</text>
        <text x="430" y="80" fill="#eef7ff" font-size="11" text-anchor="middle">Gains electrons (−)</text>
        <text x="430" y="96" fill="#9ceeff" font-size="10.5" text-anchor="middle">Net Negative Charge</text>
      </svg>
    `;
  }

  if (type === 'neutral_polarization') {
    return `
      <svg viewBox="0 0 540 135" class="circuit-svg" role="img" aria-label="Charged balloon attracting neutral paper via charge redistribution">
        <rect x="8" y="8" width="524" height="119" rx="8" fill="#091b2f" stroke="#38e0f5" stroke-width="1.5"/>
        <text x="270" y="28" fill="#9ceeff" font-size="12.5" font-weight="700" text-anchor="middle">CHARGE REDISTRIBUTION IN A NEUTRAL OBJECT</text>
        <ellipse cx="145" cy="76" rx="68" ry="32" fill="#1e3c6b" stroke="#38e0f5" stroke-width="2"/>
        <text x="145" y="72" fill="#9ceeff" font-size="12" font-weight="700" text-anchor="middle">BALLOON (− − −)</text>
        <text x="145" y="90" fill="#cde5f7" font-size="10" text-anchor="middle">Net Negative Charge</text>

        <line x1="224" y1="76" x2="294" y2="76" stroke="#42e89d" stroke-width="3" stroke-dasharray="5 4"/>
        <text x="259" y="66" fill="#42e89d" font-size="10.5" font-weight="700" text-anchor="middle">ATTRACTS</text>

        <rect x="304" y="46" width="195" height="60" rx="8" fill="#1c2a3a" stroke="#ffd27d" stroke-width="2"/>
        <rect x="306" y="48" width="94" height="56" rx="6" fill="rgba(255,183,66,0.18)"/>
        <rect x="401" y="48" width="96" height="56" rx="6" fill="rgba(56,224,245,0.16)"/>
        <text x="353" y="72" fill="#ffd27d" font-size="13" font-weight="700" text-anchor="middle">+  +  +</text>
        <text x="353" y="92" fill="#ffe6b0" font-size="10" text-anchor="middle">Near side (+)</text>
        <text x="449" y="72" fill="#38e0f5" font-size="13" font-weight="700" text-anchor="middle">−  −  −</text>
        <text x="449" y="92" fill="#9ceeff" font-size="10" text-anchor="middle">Electrons shift away</text>
      </svg>
    `;
  }

  if (type === 'attraction_repulsion') {
    return `
      <svg viewBox="0 0 540 135" class="circuit-svg" role="img" aria-label="Like charges repel and opposite charges attract without touching">
        <rect x="8" y="8" width="252" height="119" rx="8" fill="#091b2f" stroke="#c084fc" stroke-width="1.5"/>
        <text x="134" y="28" fill="#d8b4fe" font-size="12" font-weight="700" text-anchor="middle">LIKE CHARGES REPEL</text>
        <circle cx="84" cy="74" r="20" fill="#133d61" stroke="#38e0f5" stroke-width="2"/>
        <text x="84" y="80" fill="#9ceeff" font-size="18" font-weight="700" text-anchor="middle">−</text>
        <circle cx="184" cy="74" r="20" fill="#133d61" stroke="#38e0f5" stroke-width="2"/>
        <text x="184" y="80" fill="#9ceeff" font-size="18" font-weight="700" text-anchor="middle">−</text>
        <text x="44" y="79" fill="#d8b4fe" font-size="16" font-weight="700" text-anchor="middle">←</text>
        <text x="224" y="79" fill="#d8b4fe" font-size="16" font-weight="700" text-anchor="middle">→</text>
        <text x="134" y="114" fill="#cde5f7" font-size="10.5" text-anchor="middle">(− / −) and (+ / +) push apart</text>

        <rect x="280" y="8" width="252" height="119" rx="8" fill="#091b2f" stroke="#42e89d" stroke-width="1.5"/>
        <text x="406" y="28" fill="#42e89d" font-size="12" font-weight="700" text-anchor="middle">OPPOSITE CHARGES ATTRACT</text>
        <circle cx="356" cy="74" r="20" fill="#422611" stroke="#ffb742" stroke-width="2"/>
        <text x="356" y="80" fill="#ffd27d" font-size="18" font-weight="700" text-anchor="middle">+</text>
        <circle cx="456" cy="74" r="20" fill="#133d61" stroke="#38e0f5" stroke-width="2"/>
        <text x="456" y="80" fill="#9ceeff" font-size="18" font-weight="700" text-anchor="middle">−</text>
        <text x="406" y="79" fill="#42e89d" font-size="16" font-weight="700" text-anchor="middle">→ ←</text>
        <text x="406" y="114" fill="#cde5f7" font-size="10.5" text-anchor="middle">(+ / −) pull together without contact</text>
      </svg>
    `;
  }

  if (type === 'electrical_discharge') {
    return `
      <svg viewBox="0 0 540 130" class="circuit-svg" role="img" aria-label="Electrical discharge from static buildup to spark and safe grounding">
        <rect x="8" y="8" width="524" height="114" rx="8" fill="#091b2f" stroke="#ffb742" stroke-width="1.5"/>
        <text x="270" y="28" fill="#ffd27d" font-size="12.5" font-weight="700" text-anchor="middle">ELECTRICAL DISCHARGE — DOORKNOB SPARK TO LIGHTNING</text>
        <rect x="26" y="44" width="146" height="62" rx="6" fill="#2a1c3b" stroke="#c084fc" stroke-width="1.5"/>
        <text x="99" y="66" fill="#d8b4fe" font-size="11.5" font-weight="700" text-anchor="middle">CHARGE BUILDUP</text>
        <text x="99" y="85" fill="#cde5f7" font-size="10.5" text-anchor="middle">Excess electrons gather</text>

        <polyline points="184,75 202,65 198,78 218,68 214,82 234,74" fill="none" stroke="#ffd27d" stroke-width="3" class="spark-arc"/>

        <rect x="242" y="44" width="136" height="62" rx="6" fill="#2a2210" stroke="#ffb742" stroke-width="1.5"/>
        <text x="310" y="66" fill="#ffd27d" font-size="11.5" font-weight="700" text-anchor="middle">SUDDEN SPARK</text>
        <text x="310" y="85" fill="#cde5f7" font-size="10.5" text-anchor="middle">Rapid charge jump</text>

        <line x1="384" y1="75" x2="404" y2="75" stroke="#42e89d" stroke-width="3"/>
        <polygon points="404,69 414,75 404,81" fill="#42e89d"/>

        <rect x="418" y="44" width="98" height="62" rx="6" fill="#10362a" stroke="#42e89d" stroke-width="1.5"/>
        <text x="467" y="66" fill="#42e89d" font-size="11.5" font-weight="700" text-anchor="middle">GROUNDING</text>
        <text x="467" y="85" fill="#ecfff6" font-size="10" text-anchor="middle">Safe dissipation</text>
      </svg>
    `;
  }

  if (type === 'magnetic_fields_poles') {
    return `
      <svg viewBox="0 0 540 135" class="circuit-svg" role="img" aria-label="Opposite magnetic poles attract and like magnetic poles repel without touching">
        <rect x="8" y="8" width="252" height="119" rx="8" fill="#091b2f" stroke="#42e89d" stroke-width="1.5"/>
        <text x="134" y="28" fill="#42e89d" font-size="12" font-weight="700" text-anchor="middle">OPPOSITE POLES ATTRACT</text>
        <rect x="26" y="54" width="44" height="32" rx="4" fill="#1f74c7"/><rect x="70" y="54" width="44" height="32" rx="4" fill="#d93248"/>
        <text x="48" y="75" fill="#fff" font-size="14" font-weight="700" text-anchor="middle">S</text>
        <text x="92" y="75" fill="#fff" font-size="14" font-weight="700" text-anchor="middle">N</text>
        <text x="134" y="75" fill="#42e89d" font-size="14" font-weight="700" text-anchor="middle">→ ←</text>
        <rect x="154" y="54" width="44" height="32" rx="4" fill="#1f74c7"/><rect x="198" y="54" width="44" height="32" rx="4" fill="#d93248"/>
        <text x="176" y="75" fill="#fff" font-size="14" font-weight="700" text-anchor="middle">S</text>
        <text x="220" y="75" fill="#fff" font-size="14" font-weight="700" text-anchor="middle">N</text>
        <text x="134" y="112" fill="#cde5f7" font-size="10.5" text-anchor="middle">N ↔ S pull together across space</text>

        <rect x="280" y="8" width="252" height="119" rx="8" fill="#091b2f" stroke="#ffb742" stroke-width="1.5"/>
        <text x="406" y="28" fill="#ffd27d" font-size="12" font-weight="700" text-anchor="middle">LIKE POLES REPEL</text>
        <rect x="298" y="54" width="44" height="32" rx="4" fill="#1f74c7"/><rect x="342" y="54" width="44" height="32" rx="4" fill="#d93248"/>
        <text x="320" y="75" fill="#fff" font-size="14" font-weight="700" text-anchor="middle">S</text>
        <text x="364" y="75" fill="#fff" font-size="14" font-weight="700" text-anchor="middle">N</text>
        <text x="406" y="75" fill="#ffd27d" font-size="14" font-weight="700" text-anchor="middle">← →</text>
        <rect x="426" y="54" width="44" height="32" rx="4" fill="#d93248"/><rect x="470" y="54" width="44" height="32" rx="4" fill="#1f74c7"/>
        <text x="448" y="75" fill="#fff" font-size="14" font-weight="700" text-anchor="middle">N</text>
        <text x="492" y="75" fill="#fff" font-size="14" font-weight="700" text-anchor="middle">S</text>
        <text x="406" y="112" fill="#cde5f7" font-size="10.5" text-anchor="middle">N ↔ N and S ↔ S push apart</text>
      </svg>
    `;
  }

  if (type === 'magnetic_distance_strength') {
    return `
      <svg viewBox="0 0 540 124" class="circuit-svg" role="img" aria-label="Magnetic force increases strongly as distance decreases">
        <rect x="8" y="8" width="524" height="108" rx="8" fill="#091b2f" stroke="#38bdf8" stroke-width="1.5"/>
        <text x="270" y="28" fill="#7dd3fc" font-size="12.5" font-weight="700" text-anchor="middle">MAGNETIC FORCE DEPENDS ON DISTANCE</text>
        <rect x="28" y="44" width="224" height="58" rx="6" fill="#10362a" stroke="#42e89d" stroke-width="1.5"/>
        <text x="140" y="66" fill="#42e89d" font-size="12" font-weight="700" text-anchor="middle">CLOSE DISTANCE → STRONG FORCE</text>
        <text x="140" y="86" fill="#ecfff6" font-size="10.5" text-anchor="middle">Dense field near poles pulls/pushes hard</text>
        <rect x="288" y="44" width="224" height="58" rx="6" fill="#1a2940" stroke="#ffb742" stroke-width="1.5"/>
        <text x="400" y="66" fill="#ffd27d" font-size="12" font-weight="700" text-anchor="middle">FAR DISTANCE → WEAK FORCE</text>
        <text x="400" y="86" fill="#cde5f7" font-size="10.5" text-anchor="middle">Magnetic field spreads out & weakens</text>
      </svg>
    `;
  }

  if (type === 'magnetic_materials_concept') {
    return `
      <svg viewBox="0 0 540 132" class="circuit-svg" role="img" aria-label="Comparison of magnetic ferromagnetic metals versus non-magnetic metals and non-metals">
        <rect x="8" y="8" width="252" height="116" rx="8" fill="#091b2f" stroke="#42e89d" stroke-width="1.5"/>
        <text x="134" y="28" fill="#42e89d" font-size="12" font-weight="700" text-anchor="middle">MAGNETIC (ATTRACTED)</text>
        <text x="134" y="56" fill="#eef7ff" font-size="12" font-weight="700" text-anchor="middle">Iron • Nickel • Cobalt</text>
        <text x="134" y="76" fill="#9ceeff" font-size="11.5" text-anchor="middle">Ordinary Iron-Based Magnetic Steel</text>
        <text x="134" y="104" fill="#cde5f7" font-size="10.5" text-anchor="middle">Ferromagnetic materials respond strongly</text>

        <rect x="280" y="8" width="252" height="116" rx="8" fill="#091b2f" stroke="#ffb742" stroke-width="1.5"/>
        <text x="406" y="28" fill="#ffd27d" font-size="12" font-weight="700" text-anchor="middle">NOT MAGNETIC (NO PULL)</text>
        <text x="406" y="56" fill="#ffd27d" font-size="12" font-weight="700" text-anchor="middle">Metals: Copper • Aluminum</text>
        <text x="406" y="76" fill="#cde5f7" font-size="11.5" text-anchor="middle">Non-Metals: Plastic • Wood • Glass</text>
        <text x="406" y="104" fill="#ff9aa4" font-size="10.5" font-weight="700" text-anchor="middle">NOT all metals are magnetic!</text>
      </svg>
    `;
  }

  if (type === 'magnetic_field_visualization') {
    return `
      <svg viewBox="0 0 540 135" class="circuit-svg" role="img" aria-label="Bar magnet with curved magnetic field lines exiting North and entering South">
        <rect x="8" y="8" width="524" height="119" rx="8" fill="#091b2f" stroke="#c084fc" stroke-width="1.5"/>
        <text x="270" y="26" fill="#d8b4fe" font-size="12" font-weight="700" text-anchor="middle">MAGNETIC FIELD MODEL (VISUAL REPRESENTATION — NOT PHYSICAL WIRES)</text>
        <path d="M335 66 C390 28, 150 28, 205 66" fill="none" stroke="#38e0f5" stroke-width="2" stroke-dasharray="6 4"/>
        <path d="M335 76 C390 114, 150 114, 205 76" fill="none" stroke="#38e0f5" stroke-width="2" stroke-dasharray="6 4"/>
        <rect x="205" y="56" width="65" height="30" rx="4" fill="#1f74c7"/><rect x="270" y="56" width="65" height="30" rx="4" fill="#d93248"/>
        <text x="237" y="76" fill="#fff" font-size="14" font-weight="700" text-anchor="middle">S</text>
        <text x="302" y="76" fill="#fff" font-size="14" font-weight="700" text-anchor="middle">N</text>
        <text x="270" y="42" fill="#ffd27d" font-size="11" font-weight="700" text-anchor="middle">← Field lines exit N and enter S</text>
        <text x="270" y="116" fill="#9ceeff" font-size="10.5" text-anchor="middle">Compass needles align tangentially along the local magnetic field</text>
      </svg>
    `;
  }

  if (type === 'current_magnetic_field') {
    return `
      <svg viewBox="0 0 540 130" class="circuit-svg" role="img" aria-label="Electric current flowing through a wire creates a circular magnetic field that deflects a compass">
        <rect x="8" y="8" width="524" height="114" rx="8" fill="#091b2f" stroke="#fb923c" stroke-width="1.5"/>
        <text x="270" y="28" fill="#fdba74" font-size="12.5" font-weight="700" text-anchor="middle">ELECTRIC CURRENT CREATES A MAGNETIC FIELD (SOL PS.9e)</text>
        <line x1="40" y1="68" x2="500" y2="68" stroke="#e6884c" stroke-width="8" stroke-linecap="round"/>
        <line x1="40" y1="68" x2="500" y2="68" stroke="#38e0f5" stroke-width="3" class="current-flow-line"/>
        <ellipse cx="180" cy="68" rx="18" ry="34" fill="none" stroke="#38e0f5" stroke-width="2" stroke-dasharray="5 3"/>
        <ellipse cx="360" cy="68" rx="18" ry="34" fill="none" stroke="#38e0f5" stroke-width="2" stroke-dasharray="5 3"/>
        <circle cx="270" cy="96" r="18" fill="#132b45" stroke="#ffd27d" stroke-width="2"/>
        <line x1="258" y1="96" x2="282" y2="96" stroke="#ff5d6c" stroke-width="3.5" stroke-linecap="round"/>
        <text x="270" y="52" fill="#9ceeff" font-size="11" font-weight="700" text-anchor="middle">Current Flow →</text>
        <text x="415" y="108" fill="#cde5f7" font-size="10.5" text-anchor="middle">Reverse current → Compass flips!</text>
      </svg>
    `;
  }

  if (type === 'electromagnet_strength') {
    return `
      <svg viewBox="0 0 540 130" class="circuit-svg" role="img" aria-label="Three factors that increase electromagnet strength: more wire turns, higher current, and an iron core">
        <rect x="8" y="8" width="524" height="114" rx="8" fill="#091b2f" stroke="#38e0f5" stroke-width="1.5"/>
        <text x="270" y="28" fill="#38e0f5" font-size="12.5" font-weight="700" text-anchor="middle">FACTORS THAT STRENGTHEN AN ELECTROMAGNET</text>
        <rect x="24" y="42" width="152" height="66" rx="6" fill="#132c4a" stroke="#fb923c" stroke-width="1.5"/>
        <text x="100" y="64" fill="#fdba74" font-size="12" font-weight="700" text-anchor="middle">1. MORE WIRE TURNS</text>
        <text x="100" y="86" fill="#cde5f7" font-size="10.5" text-anchor="middle">More loops = stronger field</text>
        <rect x="194" y="42" width="152" height="66" rx="6" fill="#132c4a" stroke="#42e89d" stroke-width="1.5"/>
        <text x="270" y="64" fill="#42e89d" font-size="12" font-weight="700" text-anchor="middle">2. HIGHER CURRENT</text>
        <text x="270" y="86" fill="#cde5f7" font-size="10.5" text-anchor="middle">More electrical flow = stronger</text>
        <rect x="364" y="42" width="152" height="66" rx="6" fill="#132c4a" stroke="#ffd27d" stroke-width="1.5"/>
        <text x="440" y="64" fill="#ffd27d" font-size="12" font-weight="700" text-anchor="middle">3. IRON CORE</text>
        <text x="440" y="86" fill="#cde5f7" font-size="10.5" text-anchor="middle">Amplifies magnetic field</text>
      </svg>
    `;
  }

  if (type === 'electromagnetic_induction_concept') {
    return `
      <svg viewBox="0 0 540 130" class="circuit-svg" role="img" aria-label="Moving a magnet near a coil induces electric current; stationary magnet induces zero current">
        <rect x="8" y="8" width="252" height="114" rx="8" fill="#091b2f" stroke="#42e89d" stroke-width="1.5"/>
        <text x="134" y="28" fill="#42e89d" font-size="12" font-weight="700" text-anchor="middle">MOVING MAGNET → CURRENT!</text>
        <rect x="28" y="54" width="42" height="26" rx="3" fill="#1f74c7"/><rect x="70" y="54" width="42" height="26" rx="3" fill="#d93248"/>
        <text x="49" y="72" fill="#fff" font-size="12" font-weight="700" text-anchor="middle">S</text>
        <text x="91" y="72" fill="#fff" font-size="12" font-weight="700" text-anchor="middle">N</text>
        <text x="134" y="72" fill="#42e89d" font-size="15" font-weight="700" text-anchor="middle">⇄</text>
        <rect x="160" y="48" width="76" height="38" rx="6" fill="#3a2314" stroke="#e6884c" stroke-width="2.5"/>
        <text x="198" y="71" fill="#ffd27d" font-size="11" font-weight="700" text-anchor="middle">COIL (+mA)</text>
        <text x="134" y="108" fill="#cde5f7" font-size="10.5" text-anchor="middle">Changing magnetic field induces current</text>

        <rect x="280" y="8" width="252" height="114" rx="8" fill="#091b2f" stroke="#ffb742" stroke-width="1.5"/>
        <text x="406" y="28" fill="#ffd27d" font-size="12" font-weight="700" text-anchor="middle">STILL MAGNET → 0 mA</text>
        <rect x="306" y="54" width="42" height="26" rx="3" fill="#1f74c7"/><rect x="348" y="54" width="42" height="26" rx="3" fill="#d93248"/>
        <text x="327" y="72" fill="#fff" font-size="12" font-weight="700" text-anchor="middle">S</text>
        <text x="369" y="72" fill="#fff" font-size="12" font-weight="700" text-anchor="middle">N</text>
        <rect x="424" y="48" width="84" height="38" rx="6" fill="#1c2a3a" stroke="#6284a3" stroke-width="2"/>
        <text x="466" y="71" fill="#9ebbd4" font-size="11" font-weight="700" text-anchor="middle">COIL (0 mA)</text>
        <text x="406" y="108" fill="#cde5f7" font-size="10.5" text-anchor="middle">No change in field → No induced current</text>
      </svg>
    `;
  }

  if (type === 'electric_motors_concept') {
    return `
      <svg viewBox="0 0 540 124" class="circuit-svg" role="img" aria-label="Electric motor transforms electrical energy into mechanical energy">
        <rect x="8" y="10" width="524" height="104" rx="8" fill="#091b2f" stroke="#38e0f5" stroke-width="1.5"/>
        <text x="270" y="30" fill="#38e0f5" font-size="12.5" font-weight="700" text-anchor="middle">ELECTRIC MOTOR ENERGY TRANSFORMATION (SOL PS.9f)</text>
        <rect x="26" y="46" width="142" height="52" rx="6" fill="#153554" stroke="#38e0f5" stroke-width="1.5"/>
        <text x="97" y="68" fill="#9ceeff" font-size="11.5" font-weight="700" text-anchor="middle">ELECTRICAL ENERGY</text>
        <text x="97" y="86" fill="#cde5f7" font-size="10" text-anchor="middle">Battery / Power Grid</text>
        <line x1="172" y1="72" x2="202" y2="72" stroke="#ffd27d" stroke-width="3"/><polygon points="202,66 212,72 202,78" fill="#ffd27d"/>
        <rect x="216" y="46" width="112" height="52" rx="6" fill="#2c2414" stroke="#ffd27d" stroke-width="1.5"/>
        <text x="272" y="68" fill="#ffd27d" font-size="11.5" font-weight="700" text-anchor="middle">MOTOR COIL</text>
        <text x="272" y="86" fill="#cde5f7" font-size="10" text-anchor="middle">Current + Magnet</text>
        <line x1="332" y1="72" x2="362" y2="72" stroke="#42e89d" stroke-width="3"/><polygon points="362,66 372,72 362,78" fill="#42e89d"/>
        <rect x="376" y="46" width="138" height="52" rx="6" fill="#10362a" stroke="#42e89d" stroke-width="1.5"/>
        <text x="445" y="68" fill="#42e89d" font-size="11.5" font-weight="700" text-anchor="middle">MECHANICAL ENERGY</text>
        <text x="445" y="86" fill="#ecfff6" font-size="10" text-anchor="middle">Spinning Fan / Wheels</text>
      </svg>
    `;
  }

  if (type === 'electric_generators_concept') {
    return `
      <svg viewBox="0 0 540 124" class="circuit-svg" role="img" aria-label="Electrical generator transforms mechanical energy into electrical energy then light and thermal energy">
        <rect x="8" y="10" width="524" height="104" rx="8" fill="#091b2f" stroke="#facc15" stroke-width="1.5"/>
        <text x="270" y="30" fill="#fde047" font-size="12.5" font-weight="700" text-anchor="middle">ELECTRICAL GENERATOR TRANSFORMATION (SOL PS.9f)</text>
        <rect x="22" y="46" width="144" height="52" rx="6" fill="#10362a" stroke="#42e89d" stroke-width="1.5"/>
        <text x="94" y="68" fill="#42e89d" font-size="11.5" font-weight="700" text-anchor="middle">MECHANICAL ENERGY</text>
        <text x="94" y="86" fill="#ecfff6" font-size="10" text-anchor="middle">Crank / Wind / Water</text>
        <line x1="170" y1="72" x2="196" y2="72" stroke="#fde047" stroke-width="3"/><polygon points="196,66 206,72 196,78" fill="#fde047"/>
        <rect x="210" y="46" width="136" height="52" rx="6" fill="#153554" stroke="#38e0f5" stroke-width="1.5"/>
        <text x="278" y="68" fill="#9ceeff" font-size="11.5" font-weight="700" text-anchor="middle">ELECTRICAL ENERGY</text>
        <text x="278" y="86" fill="#cde5f7" font-size="10" text-anchor="middle">Induced in Coil</text>
        <line x1="350" y1="72" x2="376" y2="72" stroke="#ffb742" stroke-width="3"/><polygon points="376,66 386,72 376,78" fill="#ffb742"/>
        <rect x="390" y="46" width="128" height="52" rx="6" fill="#2c2414" stroke="#ffb742" stroke-width="1.5"/>
        <text x="454" y="68" fill="#ffd27d" font-size="11" font-weight="700" text-anchor="middle">LIGHT &amp; THERMAL</text>
        <text x="454" y="86" fill="#cde5f7" font-size="10" text-anchor="middle">Illuminated Bulb</text>
      </svg>
    `;
  }

  if (type === 'motors_vs_generators') {
    return `
      <svg viewBox="0 0 540 124" class="circuit-svg" role="img" aria-label="Motors convert electrical to mechanical energy while generators convert mechanical to electrical energy">
        <rect x="8" y="8" width="252" height="108" rx="8" fill="#091b2f" stroke="#38e0f5" stroke-width="1.5"/>
        <text x="134" y="28" fill="#38e0f5" font-size="12" font-weight="700" text-anchor="middle">ELECTRIC MOTOR</text>
        <text x="134" y="54" fill="#eef7ff" font-size="12" font-weight="700" text-anchor="middle">Electrical → Mechanical</text>
        <text x="134" y="80" fill="#9ceeff" font-size="11" text-anchor="middle">Fans • Blenders • Washers • EVs</text>
        <text x="134" y="102" fill="#cde5f7" font-size="10" text-anchor="middle">Uses electricity to create motion</text>

        <rect x="280" y="8" width="252" height="108" rx="8" fill="#091b2f" stroke="#facc15" stroke-width="1.5"/>
        <text x="406" y="28" fill="#fde047" font-size="12" font-weight="700" text-anchor="middle">ELECTRICAL GENERATOR</text>
        <text x="406" y="54" fill="#eef7ff" font-size="12" font-weight="700" text-anchor="middle">Mechanical → Electrical</text>
        <text x="406" y="80" fill="#ffd27d" font-size="11" text-anchor="middle">Wind Turbines • Hydro • Dynamos</text>
        <text x="406" y="102" fill="#cde5f7" font-size="10" text-anchor="middle">Uses motion to induce electricity</text>
      </svg>
    `;
  }

  return `
    <svg viewBox="0 0 540 128" class="circuit-svg" role="img" aria-label="Energy transformation diagram from chemical energy to electrical energy to light and thermal energy">
      <rect x="8" y="14" width="146" height="100" rx="8" fill="#0e2a45" stroke="#38e0f5" stroke-width="1.5"/>
      <text x="81" y="42" fill="#38e0f5" font-size="13" font-weight="700" text-anchor="middle">BATTERY</text>
      <text x="81" y="65" fill="#eef7ff" font-size="12" text-anchor="middle">Chemical Energy</text>
      <text x="81" y="84" fill="#9ebbd4" font-size="11" text-anchor="middle">→ Electrical Energy</text>

      <line x1="158" y1="64" x2="194" y2="64" stroke="#ffd27d" stroke-width="4"/>
      <polygon points="194,57 206,64 194,71" fill="#ffd27d"/>

      <rect x="208" y="14" width="132" height="100" rx="8" fill="#0e2a45" stroke="#42e89d" stroke-width="1.5"/>
      <text x="274" y="42" fill="#42e89d" font-size="13" font-weight="700" text-anchor="middle">WIRES &amp; SWITCH</text>
      <text x="274" y="65" fill="#eef7ff" font-size="12" text-anchor="middle">Transfers</text>
      <text x="274" y="84" fill="#9ceeff" font-size="11" text-anchor="middle">Electrical Energy</text>

      <line x1="344" y1="64" x2="380" y2="64" stroke="#ffd27d" stroke-width="4"/>
      <polygon points="380,57 392,64 380,71" fill="#ffd27d"/>

      <rect x="394" y="14" width="138" height="100" rx="8" fill="#2a2414" stroke="#ffb742" stroke-width="1.5"/>
      <text x="463" y="42" fill="#ffd27d" font-size="13" font-weight="700" text-anchor="middle">LIGHT BULB</text>
      <text x="463" y="65" fill="#fff8e0" font-size="12" text-anchor="middle">Light (Radiant)</text>
      <text x="463" y="84" fill="#ffb742" font-size="12" text-anchor="middle">+ Thermal (Heat)</text>
    </svg>
  `;
}
