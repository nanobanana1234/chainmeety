const { writeFileSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");
const { ethers, network } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  const treasury = process.env.PROTOCOL_TREASURY_ADDRESS || deployer.address;

  console.log(`Deploying contracts with ${deployer.address}`);
  console.log(`Protocol treasury -> ${treasury}`);

  const factory = await ethers.deployContract("EventFactory", [deployer.address, treasury]);
  await factory.waitForDeployment();

  const ticketAddress = await factory.ticketContract();
  const sbtAddress = await factory.attendanceSBT();

  console.log(`EventFactory deployed at ${factory.target}`);
  console.log(`EventTicket deployed at ${ticketAddress}`);
  console.log(`AttendanceSBT deployed at ${sbtAddress}`);

  const payload = {
    network: network.name,
    deployedAt: new Date().toISOString(),
    deployer: deployer.address,
    treasury,
    EventFactory: factory.target,
    EventTicket: ticketAddress,
    AttendanceSBT: sbtAddress,
  };

  const outDir = join(__dirname, "..", "deployments");
  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, `${network.name}.json`);
  writeFileSync(file, JSON.stringify(payload, null, 2));
  console.log(`Saved deployment info to ${file}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

