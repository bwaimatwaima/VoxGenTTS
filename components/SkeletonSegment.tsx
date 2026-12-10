import React from 'react';

const SkeletonSegment = () => (
  <div className="animate-pulse p-4 bg-[#18181b] border border-[#27272a]">
    <div className="flex items-center gap-4">
      <div className="w-10 h-10 bg-[#27272a] shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-2.5 bg-[#27272a] w-1/4" />
        <div className="h-3.5 bg-[#27272a] w-3/4" />
      </div>
      <div className="w-6 h-6 bg-[#27272a] rounded-full" />
    </div>
  </div>
);

export default SkeletonSegment;