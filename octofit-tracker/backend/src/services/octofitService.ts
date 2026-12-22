import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

const validActivityTypes = new Set(['run', 'cycle', 'walk', 'strength', 'swim', 'hike', 'yoga']);

function clientError(message: string, status = 400) {
  return Object.assign(new Error(message), { status });
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') throw clientError('Activity data is required');
  const data = input as Record<string, unknown>;
  if (!isObjectId(data.userId)) throw clientError('A valid userId is required');
  if (!isObjectId(data.teamId)) throw clientError('A valid teamId is required');
  if (typeof data.type !== 'string' || !validActivityTypes.has(data.type.trim().toLowerCase())) {
    throw clientError('A valid activity type is required');
  }
  if (typeof data.minutes !== 'number' || !Number.isInteger(data.minutes) || data.minutes <= 0) {
    throw clientError('Minutes must be a positive integer');
  }

  const [user, team] = await Promise.all([
    User.findById(data.userId).lean(),
    Team.findById(data.teamId).lean(),
  ]);
  if (!user) throw clientError('User does not exist', 404);
  if (!team) throw clientError('Team does not exist', 404);

  return Activity.create({
    user: user._id,
    team: team._id,
    type: data.type.trim().toLowerCase(),
    minutes: data.minutes,
    points: data.minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') throw clientError('Team data is required');
  const data = input as Record<string, unknown>;
  if (typeof data.name !== 'string' || data.name.trim().length === 0) {
    throw clientError('A team name is required');
  }

  const memberValues = data.members === undefined ? [] : data.members;
  if (!Array.isArray(memberValues)) throw clientError('Members must be an array');
  if (!memberValues.every(isObjectId)) throw clientError('Every member must have a valid userId');

  const memberIds = [...new Set(memberValues)];
  if (memberIds.length > 0) {
    const memberCount = await User.countDocuments({ _id: { $in: memberIds } });
    if (memberCount !== memberIds.length) throw clientError('One or more team members do not exist', 404);
  }

  return Team.create({
    name: data.name.trim(),
    mascot: typeof data.mascot === 'string' ? data.mascot.trim() : '',
    members: memberIds,
  });
}

export async function getLeaderboard() {
  const activities = await Activity.find().populate('team', 'name').lean();
  const totals = new Map<string, { teamName: string; totalPoints: number }>();

  for (const activity of activities) {
    const team = activity.team as unknown as { _id: mongoose.Types.ObjectId; name: string } | null;
    if (!team) continue;
    const key = team._id.toString();
    const current = totals.get(key) ?? { teamName: team.name, totalPoints: 0 };
    current.totalPoints += activity.points;
    totals.set(key, current);
  }

  return [...totals.values()]
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  if (typeof userEmail !== 'string' || userEmail.trim().length === 0) {
    throw clientError('A valid user email is required');
  }
  const user = await User.findOne({ email: userEmail.trim().toLowerCase() }).lean();
  if (!user) throw clientError('User not found', 404);

  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  const activityFocus: Record<string, string> = {
    run: 'endurance',
    cycle: 'endurance',
    walk: 'mobility',
    strength: 'strength',
    swim: 'endurance',
  };
  const focus = recentActivity?.type ? activityFocus[recentActivity.type] ?? user.fitnessGoal : user.fitnessGoal;
  const reason = recentActivity?.type
    ? `Based on your recent ${recentActivity.type} activity`
    : `Based on your ${user.fitnessGoal} fitness goal`;

  const workouts = await Workout.find({ focus }).limit(1).lean();
  if (workouts.length > 0) return workouts.map((workout) => ({ ...workout, reason }));

  const fallback = await Workout.find().limit(1).lean();
  return fallback.map((workout) => ({ ...workout, reason }));
}

export { User };
