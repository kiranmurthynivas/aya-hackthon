const hre = require("hardhat");

async function main() {
  console.log("Deploying StakingVault contract...");

  const StakingVault = await hre.ethers.getContractFactory("StakingVault");
  const stakingVault = await StakingVault.deploy();

  await stakingVault.waitForDeployment();

  const address = await stakingVault.getAddress();
  console.log("StakingVault deployed to:", address);

  // Verify the contract on Etherscan
  if (hre.network.name !== "localhost") {
    console.log("Waiting for block confirmations...");
    await stakingVault.deploymentTransaction().wait(6);
    await verify(address, []);
  }
}

async function verify(contractAddress, args) {
  console.log("Verifying contract...");
  try {
    await hre.run("verify:verify", {
      address: contractAddress,
      constructorArguments: args,
    });
  } catch (e) {
    if (e.message.toLowerCase().includes("already verified")) {
      console.log("Already verified!");
    } else {
      console.log(e);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  }); 