import { DialogueLine } from '../types';

export const ARRIVAL_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'Whoa—did you see that?! Another power surge just knocked out the east wing towers!',
  },
  {
    speaker: 'nova',
    text: 'Hi! I’m NOVA, the AI science companion here at Nexus Research Institute. I’m so glad you made it—you’re our newly recruited junior scientist, right?',
    choices: [
      {
        label: 'Yes! What caused the blackout?',
        reply:
          'We aren’t completely sure yet! A mysterious electrical failure knocked our main systems offline, and emergency amber lights are barely keeping the hallways lit.',
        replySpeaker: 'nova',
      },
      {
        label: 'I’m ready to help! Where do we start?',
        reply:
          'Love that energy! Dr. Maya Chen—our lead Electrical Systems Engineer—is already inside trying to bring the lab back online.',
        replySpeaker: 'nova',
      },
    ],
  },
  {
    speaker: 'nova',
    text: 'Your first objective is logged: MISSION 1 — Report to the Electrical Systems Laboratory. Click the illuminated entrance ahead whenever you’re ready to step inside!',
  },
];

export const LAB_INTRO_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'chen',
    text: 'Welcome to the Electrical Systems Laboratory! I’m Dr. Maya Chen. Sorry about the dim lighting—our overhead lighting circuit went completely dark during the surge.',
  },
  {
    speaker: 'nova',
    text: 'Dr. Chen, our junior scientist is here to help investigate and restore power!',
  },
  {
    speaker: 'chen',
    text: 'Perfect timing. Before we touch the main breaker panel, let’s make sure we’re on the same page about how an electric circuit actually transfers energy.',
    choices: [
      {
        label: 'Why does a circuit need a complete loop?',
        reply:
          'Great question! Think of electrical energy moving through a closed track—if there is even one gap anywhere in the conducting pathway, electric current stops immediately.',
        replySpeaker: 'chen',
      },
      {
        label: 'Show me how the circuit components work!',
        reply:
          'Gladly! I set up a safe interactive model on my tablet so you can inspect each component and test the switch yourself.',
        replySpeaker: 'chen',
      },
    ],
  },
  {
    speaker: 'chen',
    text: 'Let’s open the Interactive Circuit Model. Try toggling the switch and inspecting the battery, wires, switch, and light bulb—I’ll log your notes into your Science Journal automatically.',
  },
];

export const WORKBENCH_INTRO_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'chen',
    text: 'Nice work observing how an open switch breaks the conducting pathway and a closed switch completes it!',
  },
  {
    speaker: 'chen',
    text: 'Now it’s time to practice hands-on. Head over to the central Circuit-Testing Workbench and build a working circuit from scratch.',
  },
  {
    speaker: 'nova',
    text: 'Don’t worry about making mistakes—scientists test and revise all the time! If a circuit doesn’t light up, I’ll help you spot clues without spoiling the puzzle. Click the Workbench to begin!',
  },
];

export const REPAIR_INTRO_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'chen',
    text: 'Outstanding work on the workbench! You built and tested both circuits like a real electrical engineer.',
  },
  {
    speaker: 'chen',
    text: 'Now we’re ready for the real thing: our laboratory’s Main Lighting Panel on the right wall is still offline. Something inside that circuit is preventing electrical energy from reaching the overhead lights.',
  },
  {
    speaker: 'nova',
    text: 'Let’s use our scientific investigation steps: Inspect the panel, Predict what’s wrong, Repair and Test the circuit, and Explain why it works. Click the Main Lighting Panel on the right wall!',
  },
];

export const RESTORED_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'WHOA!! Look at that—the overhead lights, holographic displays, and consoles are all back online! You did it!',
  },
  {
    speaker: 'chen',
    text: 'Incredible troubleshooting! By replacing the damaged non-conducting segment and closing the master switch, you restored a complete conducting pathway from the voltage source through the lights and back.',
  },
  {
    speaker: 'chen',
    text: 'You’ve officially earned the Circuit Explorer Research Badge—and look to the right! With power restored, the security door to the next laboratory wing is now unlocked for your next investigation.',
  },
];

// ============================================================
// CHAPTER 2: THE MATERIALS MYSTERY (SOL PS.9b & PS.1)
// ============================================================

export const CH2_EMERGENCY_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'Wait—incoming priority transmission from Wing B! It’s the Materials Research Laboratory!',
  },
  {
    speaker: 'reed',
    text: 'Hello? Electrical Systems Lab, can you hear me?! This is Dr. Elias Reed! A surge fried our main power connections—and all our replacement materials got tumbled together off the shelves!',
  },
  {
    speaker: 'nova',
    text: 'Sounds like Dr. Reed needs a scientist who knows how to investigate materials safely! Step through the unlocked right-side doorway to head into the Materials Research Laboratory.',
  },
];

export const MATERIALS_ARRIVAL_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'reed',
    text: 'Aha!! You must be the Junior Scientist who brought Dr. Chen’s lab back online! I’m Dr. Elias Reed—Materials Scientist, collector of fascinating elements, and currently… in the dark!',
  },
  {
    speaker: 'nova',
    text: 'Look around, Junior Scientist! Shelves of metals, plastics, glass, and rubber—a central Conductivity Testing Station—and that sparking control panel on the right wall.',
  },
  {
    speaker: 'reed',
    text: 'Our main electrical connector was damaged during the blackout, and every replacement sample got scrambled! Here’s the scientific catch: not all materials let electric current flow equally well.',
    choices: [
      {
        label: 'Why do some materials let electricity flow better than others?',
        reply:
          'Splendid question! Inside metals like copper, electrons can move freely from atom to atom. In materials like rubber or plastic, electrons stay tightly bound and block the flow!',
        replySpeaker: 'reed',
      },
      {
        label: 'Can we test the materials safely before repairing the panel?',
        reply:
          'Spoken like a true investigator! Never guess with electricity—first let me show you a quick live demonstration on our testing station.',
        replySpeaker: 'reed',
      },
    ],
  },
  {
    speaker: 'reed',
    text: 'Step right up to the Conductivity Demonstration! We’ll test a metal bar and a dry plastic strip in a circuit gap—and see how real electrical wires keep us safe.',
  },
];

export const MATERIALS_EXPERIMENT_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'reed',
    text: 'Marvelous! Now you’ve seen why copper conducts while plastic insulates—and how semiconductors like silicon can switch between the two under special conditions!',
  },
  {
    speaker: 'nova',
    text: 'Now it’s time for a full scientific investigation! Eight mixed samples from the shelves are loaded at the Conductivity Testing Station: copper, steel paper clip, aluminum, plastic, rubber, dry wood, glass, and dry cloth.',
  },
  {
    speaker: 'reed',
    text: 'Test each sample in the circuit gap, observe whether the bulb lights up, and record your classification in the data table. Watch for patterns in your evidence!',
  },
];

export const MATERIALS_APPLY_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'Awesome data table! Every observation is logged in your Science Journal—and the pattern is crystal clear.',
  },
  {
    speaker: 'reed',
    text: 'Now let’s apply your evidence to the damaged electrical connection on the right wall! We need to rebuild the cable with TWO layers: an inner core to carry electric current, and an outer jacket to keep us safe from electric shock.',
  },
  {
    speaker: 'nova',
    text: 'Careful—I won’t highlight the answers for you! Use your lab data table to pick the best materials. If a choice doesn’t work, our safety breaker will catch it and we’ll talk through the science!',
  },
];

export const MATERIALS_MYSTERY_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'reed',
    text: 'WOO-HOO!! The main cable is repaired and safe! Just one final hurdle before we flip the master power: three unlabeled mystery samples fell into the spare parts hopper!',
  },
  {
    speaker: 'nova',
    text: 'Ooh, a real independent investigation! Don’t judge them just by how they look—for each mystery sample, Predict, Test, Observe, Record Evidence, Classify, and Explain your conclusion!',
  },
  {
    speaker: 'reed',
    text: 'Click the Mystery Sample Analyzer at the testing station whenever you’re ready to prove your mastery!',
  },
];

export const MATERIALS_RESTORED_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'YES!! Look at those holographic analyzers, overhead lights, and testing rigs humming back to life!!',
  },
  {
    speaker: 'reed',
    text: 'Extraordinary science!! Even that dull gray graphite rod couldn’t fool you—because you trusted real experimental evidence over guesswork!',
  },
  {
    speaker: 'reed',
    text: 'Thank you for restoring the Materials Research Laboratory. You’ve earned the Materials Investigator Research Badge—and look! The security door to the next research wing just unlocked for your next adventure!',
  },
];

// ============================================================
// CHAPTER 3: THE STATIC ELECTRICITY MYSTERY (SOL PS.9a & PS.1)
// ============================================================

export const CH3_REPORT_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'Wait—we just received an unusual alert from Wing C: the Electrostatics Research Laboratory!',
  },
  {
    speaker: 'brooks',
    text: 'Hey there! I’m Dr. Amara Brooks in the Electrostatics Lab. Something wild is happening—lightweight scraps are leaping off benches, lab notes are clinging to the walls, and our main electrostatic sensor just went offline!',
  },
  {
    speaker: 'nova',
    text: 'Objects moving without being touched and a malfunctioning sensor? Sounds like static electricity! Step through the unlocked right-side doorway to head into the Electrostatics Research Lab!',
  },
];

export const ELECTRO_ARRIVAL_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'brooks',
    text: 'Welcome to the Electrostatics Research Lab! I’m Dr. Amara Brooks—so glad you and NOVA could join me. Look at that Van de Graaff generator humming and these paper scraps jumping straight toward my balloon!',
  },
  {
    speaker: 'nova',
    text: 'Whoa! Those tiny paper pieces leaped right off the bench without anything even touching them! Why are ordinary lab objects suddenly sticking together?',
  },
  {
    speaker: 'brooks',
    text: 'That’s our mystery! Every material is made of atoms containing positive protons and negative electrons. Normally, objects have balanced charges—so they’re electrically neutral.',
    choices: [
      {
        label: 'So what makes an object develop static electricity?',
        reply:
          'When an object gains or loses electrons, its charges become unbalanced! That imbalance of electric charge is what we call static electricity.',
        replySpeaker: 'brooks',
      },
      {
        label: 'Do protons move between objects too?',
        reply:
          'Great scientific question! Protons are locked tightly inside the atomic nucleus, so they stay put during static electricity experiments. Only electrons transfer between materials!',
        replySpeaker: 'brooks',
      },
    ],
  },
  {
    speaker: 'brooks',
    text: 'Let’s open the Strange Phenomenon Model on the central console so you can watch the balloon demonstration and test how transferring electrons changes an object’s net charge!',
  },
];

export const ELECTRO_BALLOON_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'brooks',
    text: 'Brilliant work with the atomic charge model! You saw firsthand that protons stay anchored in the nucleus while electrons transfer between objects.',
  },
  {
    speaker: 'nova',
    text: 'Now let’s investigate the balloon phenomenon hands-on! At the Balloon Experiment Station, we’ll observe a neutral balloon, charge it by friction, and test how it interacts with neutral paper scraps.',
  },
  {
    speaker: 'brooks',
    text: 'Remember to make predictions before you test—and watch closely to discover WHY neutral paper can still be attracted to a charged balloon!',
  },
];

export const ELECTRO_FORCES_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'Aha! Even neutral paper was attracted because the charged balloon pushed electrons slightly away inside the paper, creating a positive near side—that’s charge redistribution!',
  },
  {
    speaker: 'brooks',
    text: 'Now let’s test what happens when TWO charged objects approach each other without touching! I’ve set up suspended charged spheres in our transparent display chamber.',
  },
  {
    speaker: 'brooks',
    text: 'Predict whether each pair will attract or repel before you test it—then prove your mastery on new combinations!',
  },
];

export const ELECTRO_DISCHARGE_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'brooks',
    text: 'You nailed attraction and repulsion—like charges repel, opposite charges attract, and electric forces act right across empty space!',
  },
  {
    speaker: 'nova',
    text: 'Look over at the right wall! That’s our malfunctioning electrostatic sensor—small sparks are snapping across its housing!',
  },
  {
    speaker: 'brooks',
    text: 'Static charge has built up on the sensor casing and is discharging into the electronics. Let’s inspect the Static Discharge Station, see how sparks and even lightning work, and choose a safe way to dissipate that excess charge!',
  },
];

export const ELECTRO_CHALLENGE_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'brooks',
    text: 'Awesome engineering! Grounding the sensor safely drained the excess static charge and stopped the stray sparks!',
  },
  {
    speaker: 'brooks',
    text: 'One final research challenge before we bring the whole lab back to normal calibration: three experimental spheres in our chamber developed unknown electric charges during the surge.',
  },
  {
    speaker: 'nova',
    text: 'Here’s a clever scientific puzzle! You have known reference rods to test each mystery sphere—but watch out: attraction alone does NOT always prove two objects have opposite charges, because a charged rod can also attract a neutral object!',
  },
  {
    speaker: 'brooks',
    text: 'Gather sufficient evidence by testing, comparing results, and identifying all three spheres accurately. Head to the Electrostatic Challenge Station!',
  },
];

export const ELECTRO_RESTORED_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'WOO-HOO!! Look at the Van de Graaff halo, the holographic particle displays, and the sensor console—everything in the Electrostatics Lab is running at peak calibration!!',
  },
  {
    speaker: 'brooks',
    text: 'Phenomenal scientific reasoning! You didn’t jump to conclusions from a single attraction test—you gathered complete evidence to tell positive, negative, and neutral objects apart!',
  },
  {
    speaker: 'brooks',
    text: 'You’ve officially earned the Electrostatics Investigator Research Badge! And look to the far right—the bulkhead to our next research wing just unlocked for your future investigation!',
  },
];

// ============================================================
// CHAPTER 4: THE MAGNETIC MYSTERY (SOL PS.9d & PS.1)
// ============================================================

export const CH4_REPORT_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'Whoa—incoming priority message from Wing D: the Magnetic Research Center!',
  },
  {
    speaker: 'rivera',
    text: 'Hey there, Junior Scientist! I’m Dr. Mateo Rivera over in the Magnetic Research Center! Metal tools are sliding across our benches on their own, compasses are spinning wild, and our magnetic transport rail just stalled out!',
  },
  {
    speaker: 'nova',
    text: 'Moving metal objects and a stalled magnetic transport system? Sounds like a job for a magnetic field investigator! Step through the unlocked right-side doorway to enter the Magnetic Research Center!',
  },
];

export const MAGNETIC_ARRIVAL_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'rivera',
    text: 'Welcome to the Magnetic Research Center! I’m Dr. Mateo Rivera—physicist, inventor, and proud chief tinkerer of every levitating gadget in this room!',
  },
  {
    speaker: 'nova',
    text: 'Whoa—look at that giant experimental ring magnet, the holographic field chamber, and the shelves of metal samples! And our wide, open lab floor makes every station super easy to reach!',
  },
  {
    speaker: 'rivera',
    text: 'Thanks—I helped design the layout myself so every workstation rolls smoothly! Now here’s our mystery: our magnetic transport rail shut down, and stray magnetic forces are pulling equipment across the room without anything touching them!',
    choices: [
      {
        label: 'How can a magnet move an object without touching it?',
        reply:
          'Aha—my favorite question! Every magnet surrounds itself with an invisible magnetic field that exerts forces right across empty space!',
        replySpeaker: 'rivera',
      },
      {
        label: 'Why do magnets sometimes pull together and sometimes push apart?',
        reply:
          'Every magnet has two poles—North (N) and South (S). Whether magnets attract or repel depends completely on how their poles are oriented!',
        replySpeaker: 'rivera',
      },
    ],
  },
  {
    speaker: 'rivera',
    text: 'Let’s start with a quick hands-on demonstration at the Invisible Force Track. Move one magnet near another, flip its poles, and watch magnetic forces act across empty space!',
  },
];

export const MAGNETIC_POLES_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'rivera',
    text: 'Awesome observation! You saw firsthand that opposite poles (N ↔ S) attract and like poles (N ↔ N or S ↔ S) repel without ever touching!',
  },
  {
    speaker: 'nova',
    text: 'Now let’s head to the Magnetic Testing Workbench! You’ll drag and rotate two bar magnets, change the distance between them, make predictions before testing, and compare how distance changes magnetic force strength!',
  },
  {
    speaker: 'rivera',
    text: 'Remember: great scientists predict first, test with real evidence, and check how close-range forces compare to far-range forces!',
  },
];

export const MAGNETIC_MATERIALS_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'You mastered attraction, repulsion, and distance—closer magnets create MUCH stronger forces!',
  },
  {
    speaker: 'rivera',
    text: 'Next puzzle! During the malfunction, some metal tools flew toward the wall magnets while OTHER shiny metal bars didn’t move an inch. Wait—aren’t ALL metals magnetic?',
  },
  {
    speaker: 'nova',
    text: 'Ooh, let’s NOT guess—let’s test! Dr. Rivera laid out 9 material samples on the workbench: Iron, Nickel, Cobalt, Iron-Based Magnetic Steel, Copper, Aluminum, Plastic, Wood, and Glass. Drag the bar magnet near each one and record your Data Table!',
  },
];

export const MAGNETIC_FIELD_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'rivera',
    text: 'Boom—myth busted! Copper and aluminum are true metals, yet magnets do NOT attract them! Only ferromagnetic materials like iron, nickel, cobalt, and ordinary iron-based magnetic steel respond strongly.',
  },
  {
    speaker: 'rivera',
    text: 'Now let’s step inside my favorite station—the Magnetic Field Visualization Chamber! Even though magnetic fields are invisible, we can map them using a simple laboratory compass!',
  },
  {
    speaker: 'nova',
    text: 'Move the virtual compass around the bar magnet, rotate the magnet, and toggle Science View to see accurate magnetic field lines—remembering they are a visual model of an invisible field, not physical wires!',
  },
];

export const MAGNETIC_TRANSPORT_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'rivera',
    text: 'You mapped the invisible field like a pro! Compass needles align along field lines pointing out of the North pole and curving into the South pole.',
  },
  {
    speaker: 'nova',
    text: 'Now it’s time to apply EVERYTHING you learned to fix the Magnetic Transport System on the right side of the lab!',
  },
  {
    speaker: 'rivera',
    text: 'Three research containers—an Iron-Core Crate, a Polarized Magnet Pod, and an Aluminum Shielding Case—must be moved to their target storage bays using only magnetic forces. Examine each container, predict how it will respond, configure the track magnet, test, and refine!',
  },
];

export const MAGNETIC_RESTORED_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'WHOA!! Look at the Magnetic Research Center—the levitation sphere is glowing, the field chamber is crystal clear, and the magnetic transport rail is gliding containers smoothly overhead!!',
  },
  {
    speaker: 'rivera',
    text: 'HA! Now THAT is physics in action!! You used attraction, repulsion, field orientation, and ferromagnetic material engineering to bring the entire transport system back online!',
  },
  {
    speaker: 'rivera',
    text: 'You’ve officially earned the Magnetic Field Investigator Research Badge! And check out the security bulkhead on the far right—the next research wing of Nexus Research Institute just unlocked for your next mission!',
  },
];

// ============================================================
// CHAPTER 5: THE ELECTROMAGNETIC DISCOVERY (SOL PS.9e & PS.1)
// ============================================================

export const CH5_REPORT_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'Heads up—priority call coming in from Wing E: the Electromagnetic Research Laboratory!',
  },
  {
    speaker: 'patel',
    text: 'Hello, Junior Scientist! I’m Dr. Samira Patel, lead engineer in the Electromagnetic Research Lab! Our overhead magnetic lifting crane just lost its magnetic grip—and we have a heavy research container stuck on the loading floor!',
  },
  {
    speaker: 'nova',
    text: 'A magnet that needs electric power to lift? That’s electromagnetism! Step through the unlocked right-side doorway to enter the Electromagnetic Research Laboratory!',
  },
];

export const EM_ARRIVAL_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'patel',
    text: 'Welcome to the Electromagnetic Research Laboratory! I’m Dr. Samira Patel—so thrilled to have you and NOVA here! Look up at that overhead crane: it uses an electromagnet, not a permanent magnet, so we can switch its grip ON and OFF.',
  },
  {
    speaker: 'nova',
    text: 'Wait—how can plain copper wire and electricity act like a magnet?! Earlier we proved copper isn’t even magnetic!',
  },
  {
    speaker: 'patel',
    text: 'Aha—one of the greatest discoveries in physics! Copper itself isn’t magnetic, but whenever an ELECTRIC CURRENT flows through a wire, it creates a magnetic field around that wire!',
    choices: [
      {
        label: 'How can we detect an invisible magnetic field around a wire?',
        reply:
          'With a laboratory compass! Just like in Dr. Rivera’s lab, a compass needle deflects whenever a nearby magnetic field pushes on it.',
        replySpeaker: 'patel',
      },
      {
        label: 'Does the direction of the current matter?',
        reply:
          'You’re thinking like an electrical engineer! Reversing the electric current reverses the direction of the magnetic field—and you’ll see the compass needle swing the opposite way!',
        replySpeaker: 'patel',
      },
    ],
  },
  {
    speaker: 'patel',
    text: 'Let’s test this phenomenon right now at Station 1: The Unexpected Magnetic Field. Complete the wire circuit over the compass, close the switch, and reverse the battery to see the relationship firsthand!',
  },
];

export const EM_BUILD_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'patel',
    text: 'Incredible observation! Closing the switch sent current through the wire and deflected the compass needle—and reversing the current flipped the deflection!',
  },
  {
    speaker: 'nova',
    text: 'A single straight wire makes a gentle magnetic field—so how do engineers make one strong enough to lift heavy metal equipment?',
  },
  {
    speaker: 'patel',
    text: 'By building an ELECTROMAGNET! When we coil insulated copper wire around a ferromagnetic iron core and pass current through it, the magnetic fields of every loop add together and align the iron core!',
  },
  {
    speaker: 'patel',
    text: 'Step up to the Assembly Bench to build your own working electromagnet, lift paper clips, switch it off, and compare different numbers of wire turns!',
  },
];

export const EM_INVESTIGATE_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'patel',
    text: 'Awesome engineering! You built a real electromagnet that turns ON and OFF on command—and adding more wire turns lifted more paper clips!',
  },
  {
    speaker: 'nova',
    text: 'Now let’s run a controlled scientific investigation! Before we repair the giant overhead lift, we need solid experimental data on THREE variables: number of wire turns, amount of electric current, and having an iron core versus no core.',
  },
  {
    speaker: 'nova',
    text: 'Remember the golden rule of a FAIR INVESTIGATION (SOL PS.1): change only ONE independent variable at a time while keeping the other variables constant, and run repeated trials!',
  },
];

export const EM_INDUCTION_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'patel',
    text: 'Your data table is rock solid! More wire turns, higher electric current, and a ferromagnetic iron core all increase an electromagnet’s strength.',
  },
  {
    speaker: 'patel',
    text: 'Now here’s a mind-blowing twist! We know electric current creates a magnetic field—so can a magnetic field create an electric current?',
  },
  {
    speaker: 'nova',
    text: 'Let’s test it at Station 4: Electromagnetic Induction! Turn the hand crank to rotate a bar magnet next to a stationary copper wire coil hooked to a sensitive current meter—and check what happens when you stop turning!',
  },
];

export const EM_LIFT_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'WHOA!! Rotating the magnet induced electric current in the coil—spinning faster made a bigger current, reversing the crank flipped the response, and stopping the magnet dropped current right back to ZERO!',
  },
  {
    speaker: 'patel',
    text: 'That’s electromagnetic induction: a CHANGING magnetic field induces an electric current in a conductor! Now you have every tool needed to restore our offline Magnetic Lifting Crane on the right!',
  },
  {
    speaker: 'patel',
    text: 'Inspect the damaged crane, drag the replacement power cable and iron core into place, tune the electromagnet strength, lower it onto the 120 kg container, carry it to the bay, and flip the switch OFF to set it down safely!',
  },
];

export const EM_RESTORED_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'YES!! Look at that overhead magnetic crane gliding smoothly—holographic field displays are shining across the entire lab!!',
  },
  {
    speaker: 'patel',
    text: 'Bravo, Junior Scientist!! You proved how electric current and magnetic fields are deeply connected—from compass deflection and controllable electromagnets to electromagnetic induction!',
  },
  {
    speaker: 'patel',
    text: 'You’ve earned the Electromagnetic Engineer Research Badge! And look to the right—the heavy vault doors to the Energy Systems Engineering Center just unlocked!',
  },
];

// ============================================================
// CHAPTER 6: THE ENERGY MACHINES (SOL PS.9f, PS.9e, PS.5, PS.1)
// ============================================================

export const CH6_REPORT_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'Incoming transmission from Wing F—the Energy Systems Engineering Center! That’s the heart of Nexus Research Institute’s power grid!',
  },
  {
    speaker: 'ellis',
    text: 'Hey there, Junior Scientist! I’m Dr. Jordan Ellis, lead Energy Systems Engineer! Word travels fast—I heard you just restored Dr. Patel’s electromagnetic crane. Our main facility generator is still offline, and we need your expertise to bring the whole institute back!',
  },
  {
    speaker: 'nova',
    text: 'Step through the unlocked right-side doorway to enter the Energy Systems Engineering Center!',
  },
];

export const ENERGY_ARRIVAL_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'ellis',
    text: 'Welcome to the Energy Systems Engineering Center! I’m Dr. Jordan Ellis. Look out those panoramic windows—almost every research wing is waiting for our central generators and motors to come back online.',
  },
  {
    speaker: 'nova',
    text: 'Whoa, this hall is HUGE! Giant turbines, electric motors, generators, and power distribution consoles everywhere!',
  },
  {
    speaker: 'ellis',
    text: 'Every single machine in here uses electricity and magnetism together to transform energy from one form into another! Let’s start with one of the most useful inventions in history: the ELECTRIC MOTOR.',
    choices: [
      {
        label: 'How does an electric motor turn electricity into motion?',
        reply:
          'Inside a motor, electric current flows through a wire coil inside a magnetic field. Magnetic forces push and pull on the coil, spinning the shaft—transforming electrical energy into mechanical energy!',
        replySpeaker: 'ellis',
      },
      {
        label: 'Where do we use electric motors in everyday life?',
        reply:
          'Everywhere! Fans, blenders, washing machines, power drills, elevators, and electric vehicles all rely on electric motors!',
        replySpeaker: 'ellis',
      },
    ],
  },
  {
    speaker: 'ellis',
    text: 'Step up to the Electric Motor Station to wire up the power source, vary the electrical input, and open Science View to see current and magnetic fields working together!',
  },
];

export const ENERGY_GENERATOR_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'ellis',
    text: 'Clean work! You saw how an electric motor transforms ELECTRICAL energy into MECHANICAL energy—and how increasing the electrical input spins the rotor faster!',
  },
  {
    speaker: 'nova',
    text: 'Wait—if a motor uses electricity and magnetism to create motion, what happens if we run the idea in REVERSE and use motion to create electricity?',
  },
  {
    speaker: 'ellis',
    text: 'You just described an ELECTRICAL GENERATOR! Using electromagnetic induction, spinning a coil inside a magnetic field transforms MECHANICAL energy into ELECTRICAL energy. Try our Hand-Cranked Generator Station!',
  },
];

export const ENERGY_CLASSIFY_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'That was SO cool! Turning the crank faster lit the bulb brighter—Mechanical Energy → Electrical Energy → Light & Thermal Energy—and stopping the crank dropped the output right to zero!',
  },
  {
    speaker: 'ellis',
    text: 'Motors and generators both rely on electricity and magnetism, yet they perform OPPOSITE energy transformations. Let’s put your engineering eye to the test!',
  },
  {
    speaker: 'ellis',
    text: 'At the Machine Analysis Bench, inspect and run six real-world technologies—observe what energy goes IN and what energy comes OUT—and prove with evidence whether each machine is a Motor or a Generator!',
  },
];

export const ENERGY_STATION_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'ellis',
    text: 'Six for six! You analyzed every machine using real energy-transformation evidence instead of guessing!',
  },
  {
    speaker: 'ellis',
    text: 'Now it’s time for the big one: our institute’s Main Power Station Generator is offline. We need to inspect the turbine drive, repair a damaged electrical bus connection, restore mechanical rotation, verify electrical output, and test the connected lab equipment!',
  },
  {
    speaker: 'nova',
    text: 'Everything you learned across all six chapters comes together here! Head to the Main Power Station Console!',
  },
];

export const ENERGY_RESTORED_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'OH!! HEAR THAT HUM?! The main turbines are spinning, the cyan energy rings are blazing, and the distribution panels just flipped to GREEN!!',
  },
  {
    speaker: 'ellis',
    text: 'Outstanding engineering!! You traced the full energy chain—Mechanical Energy from the turbine → Electrical Energy from the generator → Light, Thermal, and Mechanical Energy across our labs!',
  },
  {
    speaker: 'ellis',
    text: 'You’ve officially earned the Energy Systems Engineer Research Badge!',
  },
];

// ============================================================
// FINAL MISSION: THE NEXUS RESTORATION PROTOCOL & FINALE
// ============================================================

export const FINALE_INTRO_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'WAIT A SECOND!! The central grid computer just unlocked THE NEXUS RESTORATION PROTOCOL!',
  },
  {
    speaker: 'ellis',
    text: 'Before we push full power across the entire Nexus Research Institute, safety protocol requires verifying six critical subsystems across all wings—using brand-new engineering scenarios!',
  },
  {
    speaker: 'nova',
    text: 'Every single science concept you mastered—Circuits, Conductors & Insulators, Static Electricity, Magnetic Fields, Electromagnetism, and Motors & Generators—will be essential! Ready to restore Nexus Research Institute once and for all?!',
  },
];

export const FINALE_CELEBRATION_DIALOGUE: DialogueLine[] = [
  {
    speaker: 'nova',
    text: 'ALL SIX SUBSYSTEMS VERIFIED!! INITIATING FULL INSTITUTE POWER RESTORATION!!',
  },
  {
    speaker: 'chen',
    text: 'The Electrical Systems Wing is at 100%—every corridor and lab bench is shining bright!',
  },
  {
    speaker: 'reed',
    text: 'Materials Research Wing reporting full stability—safe insulated power lines across every bay!',
  },
  {
    speaker: 'brooks',
    text: 'Electrostatics Lab sensors are calm, grounded, and perfectly calibrated!',
  },
  {
    speaker: 'rivera',
    text: 'Magnetic Research Center transport rails are gliding like butter—phenomenal physics!',
  },
  {
    speaker: 'patel',
    text: 'Electromagnetic lifting cranes and induction arrays are operating at peak precision!',
  },
  {
    speaker: 'ellis',
    text: 'Main turbines and generators are humming in perfect harmony—Nexus Research Institute is officially BACK ONLINE!',
  },
  {
    speaker: 'nova',
    text: 'Junior Scientist… you didn’t just flip switches—you investigated, predicted, experimented, analyzed evidence, and mastered Electricity & Magnetism! Let’s present your NEXUS MASTER SCIENTIST certification!',
  },
];




