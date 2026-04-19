import hre from "hardhat"

async function main() {
  const thresholdWei = hre.ethers.parseEther("500")
  const sbtThreshold = 1000n
  const baseTokenURI = "ipfs://nexus-reputation-metadata/"

  const ReputationSBT = await hre.ethers.getContractFactory("NexusReputationSBT")
  const reputationSBT = await ReputationSBT.deploy(baseTokenURI)
  await reputationSBT.waitForDeployment()

  const Escrow = await hre.ethers.getContractFactory("NexusEscrow")
  const escrow = await Escrow.deploy(
    await reputationSBT.getAddress(),
    thresholdWei,
    sbtThreshold,
  )
  await escrow.waitForDeployment()

  const escrowAddress = await escrow.getAddress()
  await (await reputationSBT.setMinter(escrowAddress)).wait()

  console.log("NexusReputationSBT:", await reputationSBT.getAddress())
  console.log("NexusEscrow:", escrowAddress)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
