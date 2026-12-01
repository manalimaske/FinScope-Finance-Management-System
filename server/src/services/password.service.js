import bcrypt from 'bcrypt';

export function createPasswordService({ cost }) {
  // Compared against when the email is unknown, so a failed login takes the same time
  // whether or not the account exists.
  let dummyHash;
  const getDummyHash = async () => {
    dummyHash ??= await bcrypt.hash('finscope-timing-equaliser', cost);
    return dummyHash;
  };

  return {
    hash: (password) => bcrypt.hash(password, cost),
    verify: (password, hash) => bcrypt.compare(password, hash),
    async verifyAgainstNothing(password) {
      await bcrypt.compare(password, await getDummyHash());
      return false;
    },
  };
}
