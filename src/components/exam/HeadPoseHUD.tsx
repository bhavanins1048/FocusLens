import { HeadDirection } from '@/types/proctoring';
import { Compass, Smartphone, Users, UserCheck, UserX } from 'lucide-react';

interface HeadPoseHUDProps {
  faceCount: number;
  yaw: number;
  pitch: number;
  roll: number;
  direction: HeadDirection;
  prohibitedObjects: string[];
  suspicionScore: number;
}

export function HeadPoseHUD({
  faceCount,
  yaw,
  pitch,
  roll,
  direction,
  prohibitedObjects,
  suspicionScore,
}: HeadPoseHUDProps) {
  const isLookingAway = direction !== 'Center';
  const hasPhone = prohibitedObjects.some((o) => o.toLowerCase().includes('phone'));

  return (
    <div className="space-y-2.5 text-xs">
      {/* Face & Object Badges */}
      <div className="grid grid-cols-2 gap-2">
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border ${
            faceCount === 1
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {faceCount === 0 ? (
            <UserX className="w-3.5 h-3.5 shrink-0" />
          ) : faceCount > 1 ? (
            <Users className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <UserCheck className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="font-medium truncate">
            {faceCount === 0
              ? 'No Face'
              : faceCount > 1
              ? `${faceCount} Faces!`
              : '1 Face OK'}
          </span>
        </div>

        <div
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border ${
            prohibitedObjects.length === 0
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-red-50 border-red-200 text-red-700 animate-pulse'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span className="font-medium truncate">
            {hasPhone
              ? 'Phone Detected!'
              : prohibitedObjects.length > 0
              ? prohibitedObjects[0]
              : 'No Prohibited Obj'}
          </span>
        </div>
      </div>

      {/* Head-Pose Compass + Angles */}
      <div className="border border-border rounded-md p-2.5 bg-background">
        <div className="flex items-center justify-between mb-2">
          <span className="flex items-center gap-1 font-medium text-muted-foreground">
            <Compass className="w-3.5 h-3.5" /> Head-Pose
          </span>
          <span
            className={`px-2 py-0.5 rounded font-semibold ${
              isLookingAway
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            {direction}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
          <div className="bg-muted/70 rounded px-2 py-1 text-center">
            <div className="text-[10px] text-muted-foreground">YAW</div>
            <div className={Math.abs(yaw) > 18 ? 'text-amber-600 font-semibold' : ''}>
              {yaw > 0 ? `+${yaw}°` : `${yaw}°`}
            </div>
          </div>
          <div className="bg-muted/70 rounded px-2 py-1 text-center">
            <div className="text-[10px] text-muted-foreground">PITCH</div>
            <div className={pitch > 16 || pitch < -15 ? 'text-amber-600 font-semibold' : ''}>
              {pitch > 0 ? `+${pitch}°` : `${pitch}°`}
            </div>
          </div>
          <div className="bg-muted/70 rounded px-2 py-1 text-center">
            <div className="text-[10px] text-muted-foreground">ROLL</div>
            <div className={Math.abs(roll) > 22 ? 'text-amber-600 font-semibold' : ''}>
              {roll > 0 ? `+${roll}°` : `${roll}°`}
            </div>
          </div>
        </div>
      </div>

      {/* Suspicion Meter */}
      <div className="border border-border rounded-md p-2.5 bg-background">
        <div className="flex items-center justify-between mb-1">
          <span className="text-muted-foreground font-medium">Suspicion Score</span>
          <span
            className={`font-mono font-bold ${
              suspicionScore >= 60
                ? 'text-red-600'
                : suspicionScore >= 25
                ? 'text-amber-600'
                : 'text-emerald-600'
            }`}
          >
            {suspicionScore} / 100
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              suspicionScore >= 60
                ? 'bg-red-500'
                : suspicionScore >= 25
                ? 'bg-amber-500'
                : 'bg-emerald-500'
            }`}
            style={{ width: `${Math.min(100, suspicionScore)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
