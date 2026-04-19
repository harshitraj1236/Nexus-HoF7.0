function getMetaMaskProvider() {
  if (typeof window === "undefined") {
    return null
  }

  if (window.ethereum?.providers?.length) {
    return (
      window.ethereum.providers.find((provider) => provider.isMetaMask) ?? null
    )
  }

  return window.ethereum?.isMetaMask ? window.ethereum : null
}

function getPhantomProvider() {
  if (typeof window === "undefined") {
    return null
  }

  if (window.phantom?.ethereum) {
    return window.phantom.ethereum
  }

  if (window.ethereum?.providers?.length) {
    return (
      window.ethereum.providers.find((provider) => provider.isPhantom) ?? null
    )
  }

  return window.ethereum?.isPhantom ? window.ethereum : null
}

export function getWalletProvider(walletType) {
  if (walletType === "METAMASK") {
    return getMetaMaskProvider()
  }

  if (walletType === "PHANTOM") {
    return getPhantomProvider()
  }

  return null
}

export async function connectWallet(walletType) {
  const provider = getWalletProvider(walletType)

  if (!provider) {
    throw new Error(
      walletType === "METAMASK"
        ? "MetaMask was not found in this browser"
        : "Phantom EVM wallet was not found in this browser",
    )
  }

  const accounts = await provider.request({
    method: "eth_requestAccounts",
  })

  const walletAddress = accounts?.[0]

  if (!walletAddress) {
    throw new Error("No wallet account was returned")
  }

  return {
    provider,
    walletAddress,
    walletType,
  }
}

export async function signWalletMessage(provider, walletAddress, message) {
  const signature = await provider.request({
    method: "personal_sign",
    params: [message, walletAddress],
  })

  if (!signature) {
    throw new Error("Wallet signature was cancelled")
  }

  return signature
}
