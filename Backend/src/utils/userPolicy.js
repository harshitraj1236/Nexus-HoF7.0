export function applyBanStatus(user) {
  const shouldBeBanned = user.reputationScore < 20

  if (user.isBanned !== shouldBeBanned) {
    user.isBanned = shouldBeBanned
  }

  return user.isBanned
}
