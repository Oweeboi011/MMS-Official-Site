export async function withTrainingFees(firestore, climbId, climb) {
  if (climb.type !== "training") return climb;
  const schedule = await firestore.doc(`trainingClimbFees/${climbId}`).get();
  const fees = schedule.exists ? schedule.data()?.fees : climb.fees;
  if (!Array.isArray(fees)) throw new Error(`Training fee schedule is missing or invalid for ${climbId}.`);
  return { ...climb, fees };
}
