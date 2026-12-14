import type { Messages } from "../../../../t";
import type { auraSay as es } from "../../../es/client/voice/auraSay";

export const auraSay: Messages<typeof es> = {
  phase9:
    "Project Event Horizon is under way. Go up to the station and open the observatory console. We need three measurements to find a safe working orbit.",
  echo: "Working orbit confirmed. We now know how to approach the singularity. The next step is to build a ship that can get there.",
  umbra: "Umbra has left the shipyard. Load reserves, check the return margin and choose an approach window.",
  deep: "We have reached the edge. Out here, gravity pulls toward the disk. Set the anchors before you leave the platform.",
  storm: "Disturbance incoming. Return to the platform or to an anchored sector.",
  supplied: "Deep base stable and supplied. We can begin the Crown.",
  corona: "First link active. The energy of the singularity now powers the colony.",
  thermal: "Critical temperature in the Crown. Safe shutdown started. Restore cooling and restart the sector.",
  dawn_ready: "All requirements are met. The commissioning console is waiting for its operators.",
  dawn_cal: "Calibration confirmed.",
  dawn_pow: "Power confirmed.",
  dawn_heat: "Dissipation confirmed.",
  dawn_go: "Anchors holding. Rings in phase. Lenses aligned.",
  dawn_capture: "Flux capture stable. The Crown is lit.",
  dawn_link: "Planetary reception confirmed. All links in service.",
  dawn_journey:
    "We began with branches and a generator. Then came the belts, the trains, fusion, and gravity. All of it brought us here.",
  dawn_final:
    "The first time we looked up at the sky, we were searching for a way off this world. Today, from here, we can keep its lights on.",
  phase8:
    "The station is ready to receive us. Open Orbital Control next to a power pole, build the port and prepare the shuttle Aurora.",
  arrival:
    "Docking confirmed. Welcome to Estrato Station. Your suit will fire its thrusters as soon as you cross the airlock.",
  discovery:
    "Reading confirmed. The energy of the singularity exceeds everything our colony produces. Take the results to the Nexus.",
  horizon: "The council has received the measurements. Project Event Horizon is authorized.",
  delivery: "To complete the automation, take the ingots from the smelter to the Nexus or to a storage.",
  connect: "Select the input of the Nexus or of a storage. Material will travel from the output to that input.",
  online: "Orbital link established. Suit systems online.",
  collect: "We will need more materials for the next blueprint. Follow the marker on your visor.",
  intro:
    "I am Aura, the intelligence of your suit. Our mission is to build an orbital station to study the singularity.",
  crew: "Your team already has facilities running. Let's get to know the colony and find where you can help.",
  move: "Walk a few steps and look around. Your visor will mark the next destination.",
  scan: "Use the scanner to locate the minerals beneath the surface.",
  ore: "Ferrite is what your first machines are made of. Hold the left mouse button on the deposit to mine it.",
  branches: "Look for branches on the ground. They are used to build machines and to fuel the generator.",
  extractor: "The extractor gathers ore for you. Craft one and place it on a ferrite deposit.",
  generator: "We need electricity. Set up a generator near the extractor and leave room for the smelter.",
  wire: "Run a cable from the generator to the machine to give it power.",
  fuel: "The generator needs fuel. Open it and load branches, logs or coal.",
  smelter: "The smelter turns ore into ingots. Place it facing the extractor's output.",
  load: "Collect the ore from the extractor and load it into the smelter. We will automate this trip soon.",
  take: "We have ingots. Collect them to research new technologies.",
  nexus: "The Nexus is the colony's center for research and delivery. Build one near the factory.",
  research: "Select Basic Logistics in the tech tree. Deliver ferrite ingots at the Nexus to unlock belts.",
  belt: "Craft belts and connect the extractor's output to the smelter's input.",
  inlet: "Now find the smelter's input. The ports must face the route.",
  success: "The first route is connected. With power and free space, the ore will reach the smelter on its own.",
  visit: "Open a machine to check its inputs, its production and its power connection.",
  phase1: "Your goal is to automate the first cargo. Check the Nexus to see what is missing.",
  phase2: "It is time to process fluids. Equip a respirator before you explore the Toxic Wasteland.",
  phase3: "Use trains and drones to connect the colony's most distant facilities.",
  phase5:
    "The station has detected gravitational fluctuations. Use a deep drill to obtain iridium and helium three. We need quantum cores to study the singularity.",
  phase6:
    "The station needs energy reserves. Build a fusion plant and an antimatter plant. Then send cells and capsules from the Nexus.",
  phase7:
    "The station has measured gravitational anomalies on the surface. Synthesize graviton crystals and forge them into coils and stabilizers. From today, gravity is a choice.",
  departure:
    "The transit ship is being assembled at the station. Very soon we will be able to leave the planet's surface.",
  anomaly:
    "You are inside a gravitational anomaly. Here rocks float and you weigh less. Collect the graviton crystals orbiting around it.",
  lowgrav: "You have entered a field of altered gravity. You will jump higher and fall more slowly.",
  phase4: "We can now prepare the orbital shipment. Review the components of the final cargo at the Nexus.",
  complete: "The station is operational. From here we will keep studying the singularity.",
  danger: "I detect a toxic atmosphere. Fall back until you have a respirator equipped.",
  power: "This machine needs electricity. Check the cables and the generation capacity.",
  stuck: "If you are missing a material, open its entry in the Codex to see how to get it.",
  full: "Your inventory is full. Store materials in a storage before you continue.",
  bad: "Check the note on your visor. It will tell you what prevents building here.",
  idle: "This machine has stopped. Open its panel to check the cause.",
  wait: "Crafting is in progress. You will find the finished gear in your inventory.",
  copper: "The next delivery includes copper. Find a deposit and select copper in the smelter.",
};
