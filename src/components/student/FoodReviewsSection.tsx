import { useEffect, useMemo, useState } from 'react';
import { MessageSquare, Send, Star, UtensilsCrossed } from 'lucide-react';
import type { Canteen, FeedbackEntry, MenuItem } from '../../types/quickbite';
import { formatTimeShort } from '../../utils/quickbiteLogic';

interface FoodReviewsSectionProps {
  canteens: Canteen[];
  menuItems: MenuItem[];
  feedback: FeedbackEntry[];
  selectedCanteenId: string;
  onSubmitFeedback: (payload: {
    orderId?: string;
    dishName?: string;
    canteenId: string;
    rating: number;
    comment: string;
    type: 'review' | 'complaint';
  }) => void;
  onShowNotice: (notice: { tone: 'success' | 'warn'; text: string }) => void;
  standalone?: boolean;
}

export function FoodReviewsSection({
  canteens,
  menuItems,
  feedback,
  selectedCanteenId,
  onSubmitFeedback,
  onShowNotice,
  standalone = false,
}: FoodReviewsSectionProps) {
  const [scope, setScope] = useState<'canteen' | 'all'>(standalone ? 'all' : 'canteen');
  const [minStars, setMinStars] = useState<number>(0);
  const [reviewCanteenId, setReviewCanteenId] = useState<string>(selectedCanteenId);
  const [selectedDish, setSelectedDish] = useState<string>('');
  const [rating, setRating] = useState<number>(5);
  const [reviewType, setReviewType] = useState<'review' | 'complaint'>('review');
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setReviewCanteenId(selectedCanteenId);
  }, [selectedCanteenId]);

  const dishesForFormCanteen = useMemo(
    () => menuItems.filter((item) => item.canteenId === reviewCanteenId),
    [menuItems, reviewCanteenId]
  );

  useEffect(() => {
    if (dishesForFormCanteen.length > 0) {
      const stillValid = dishesForFormCanteen.some((d) => d.name === selectedDish);
      if (!stillValid) {
        setSelectedDish(dishesForFormCanteen[0].name);
      }
    }
  }, [dishesForFormCanteen, selectedDish]);

  const activeCanteen = useMemo(
    () => canteens.find((c) => c.id === selectedCanteenId) ?? canteens[0],
    [canteens, selectedCanteenId]
  );

  const visibleReviews = useMemo(() => {
    return feedback.filter((entry) => {
      if (scope === 'canteen' && entry.canteenId !== selectedCanteenId) return false;
      if (minStars > 0 && entry.rating < minStars) return false;
      return true;
    });
  }, [feedback, scope, selectedCanteenId, minStars]);

  const avgDisplayRating = useMemo(() => {
    if (visibleReviews.length === 0) return activeCanteen?.rating.toFixed(1) ?? '4.6';
    const avg = visibleReviews.reduce((sum, f) => sum + f.rating, 0) / visibleReviews.length;
    return avg.toFixed(1);
  }, [visibleReviews, activeCanteen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = comment.trim();
    if (cleaned.length < 5) {
      setFormError('Please share a short food review (at least 5 characters).');
      return;
    }
    const targetCanteen = canteens.find((c) => c.id === reviewCanteenId);
    if (!targetCanteen) {
      setFormError('Please pick a canteen to review.');
      return;
    }

    setFormError(null);
    onSubmitFeedback({
      canteenId: targetCanteen.id,
      dishName: selectedDish || undefined,
      rating,
      comment: cleaned,
      type: reviewType,
    });
    setComment('');
    onShowNotice({
      tone: 'success',
      text: `Thanks! Your ${rating}★ review for ${selectedDish || targetCanteen.name} is now live.`,
    });
  };

  return (
    <section
      aria-labelledby="food-reviews-heading"
      className="rounded-[28px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5 sm:p-8 space-y-6 shadow-[0_6px_28px_rgba(28,25,23,0.03)] theme-surface"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#78716C] dark:text-[#A8A29E]">
            STUDENT FOOD REVIEWS
          </p>
          <h2
            id="food-reviews-heading"
            className="mt-1 font-display text-2xl sm:text-[32px] font-extrabold tracking-[-0.03em]"
          >
            What students are saying about the food.
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F5D6A7] dark:border-amber-800/60 bg-[#FFF8EB] dark:bg-amber-950/35 px-3.5 py-1.5 text-xs font-bold text-[#B45309] dark:text-amber-300">
            <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
            <span className="font-mono-num">{avgDisplayRating}</span>
            <span className="text-[#78716C] dark:text-[#A8A29E] font-medium">
              ({visibleReviews.length} {visibleReviews.length === 1 ? 'review' : 'reviews'})
            </span>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] p-1">
            <button
              type="button"
              onClick={() => setScope('canteen')}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                scope === 'canteen'
                  ? 'bg-[#BC3D0A] dark:bg-[#EA580C] text-white'
                  : 'text-[#6B625B] dark:text-[#A8A29E]'
              }`}
            >
              {activeCanteen?.name ?? 'This Canteen'}
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                scope === 'all'
                  ? 'bg-[#BC3D0A] dark:bg-[#EA580C] text-white'
                  : 'text-[#6B625B] dark:text-[#A8A29E]'
              }`}
            >
              All Campus
            </button>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] p-1">
            {[
              { value: 0, label: 'All' },
              { value: 5, label: '5 ★' },
              { value: 4, label: '4+ ★' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setMinStars(opt.value)}
                className={`rounded-full px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                  minStars === opt.value
                    ? 'bg-white dark:bg-[#29221E] text-[#BC3D0A] dark:text-[#FB923C] shadow-xs'
                    : 'text-[#6B625B] dark:text-[#A8A29E]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Write a Food Review Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[22px] border border-[#F0DFCE] dark:border-[#382C25] bg-[#FFFBF5] dark:bg-[#181411] p-5 space-y-4"
        noValidate
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[#BC3D0A] dark:text-[#FB923C]" />
            <h3 className="font-display text-base font-extrabold">Write a Food Review</h3>
          </div>
          <div className="flex items-center gap-1" role="group" aria-label="Food star rating">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`Rate food ${star} ${star === 1 ? 'star' : 'stars'}`}
                onClick={() => setRating(star)}
                className="p-1 rounded-lg hover:bg-[#FFF0E0] dark:hover:bg-[#29221E] transition-colors cursor-pointer"
              >
                <Star
                  className={`h-5 w-5 ${
                    star <= rating
                      ? 'fill-[#F59E0B] text-[#F59E0B]'
                      : 'text-[#C6B8AA] dark:text-[#57534E]'
                  }`}
                />
              </button>
            ))}
            <span className="ml-1.5 font-mono-num text-xs font-bold text-[#BC3D0A] dark:text-[#FB923C]">
              {rating}/5
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="review-canteen-select"
              className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#78716C] dark:text-[#A8A29E] mb-1.5"
            >
              Canteen
            </label>
            <select
              id="review-canteen-select"
              value={reviewCanteenId}
              onChange={(e) => setReviewCanteenId(e.target.value)}
              className="w-full rounded-xl border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] px-3 py-2 text-xs font-semibold focus:border-[#BC3D0A] focus:outline-none"
            >
              {canteens.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="review-dish-select"
              className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#78716C] dark:text-[#A8A29E] mb-1.5"
            >
              Dish Ordered
            </label>
            <select
              id="review-dish-select"
              value={selectedDish}
              onChange={(e) => setSelectedDish(e.target.value)}
              className="w-full rounded-xl border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] px-3 py-2 text-xs font-semibold focus:border-[#BC3D0A] focus:outline-none"
            >
              {dishesForFormCanteen.map((item) => (
                <option key={item.id} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="review-type-select"
              className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#78716C] dark:text-[#A8A29E] mb-1.5"
            >
              Category
            </label>
            <select
              id="review-type-select"
              value={reviewType}
              onChange={(e) => setReviewType(e.target.value as 'review' | 'complaint')}
              className="w-full rounded-xl border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] px-3 py-2 text-xs font-semibold focus:border-[#BC3D0A] focus:outline-none"
            >
              <option value="review">Food Review</option>
              <option value="complaint">Quality / Wait Issue</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <label htmlFor="food-review-comment" className="sr-only">
              Write your food review
            </label>
            <input
              id="food-review-comment"
              type="text"
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="How was the taste, spice level, portion size, or serving speed?"
              className="w-full rounded-xl border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] px-4 py-2.5 text-sm placeholder:text-[#9A9086] focus:border-[#BC3D0A] dark:focus:border-[#FB923C] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] dark:hover:bg-[#C2410C] px-5 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer shrink-0 shadow-[0_4px_14px_rgba(188,61,10,0.18)]"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Post Review</span>
          </button>
        </div>

        {formError ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-300"
          >
            {formError}
          </p>
        ) : null}
      </form>

      {/* Reviews Grid */}
      {visibleReviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E6D6C5] dark:border-[#332B26] p-8 text-center">
          <p className="font-display text-base font-bold">No reviews match this filter yet</p>
          <p className="mt-1 text-xs text-[#6B625B] dark:text-[#A8A29E]">
            Be the first student to rate a dish above or switch to All Campus.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleReviews.map((entry) => (
            <article
              key={entry.id}
              className="rounded-[22px] border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFFDF9] dark:bg-[#181411] p-5 flex flex-col justify-between gap-3.5"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {entry.dishName ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF2E4] dark:bg-[#2B1F16] px-3 py-1 text-[11px] font-bold text-[#BC3D0A] dark:text-[#FB923C]">
                        <UtensilsCrossed className="h-3 w-3" />
                        <span>{entry.dishName}</span>
                      </span>
                    ) : null}
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#78716C] dark:text-[#A8A29E]">
                      {entry.canteenName}
                    </span>
                  </div>

                  <div
                    className="inline-flex items-center gap-0.5 shrink-0"
                    aria-label={`Rated ${entry.rating} out of 5 stars`}
                  >
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-3.5 w-3.5 ${
                          s <= entry.rating
                            ? 'fill-[#F59E0B] text-[#F59E0B]'
                            : 'text-[#D6C9BC] dark:text-[#3D3530]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-[#292524] dark:text-[#F5EFE9]">
                  &ldquo;{entry.comment}&rdquo;
                </p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#EFE2D5] dark:border-[#332B26] text-xs text-[#78716C] dark:text-[#A8A29E]">
                <span className="font-semibold text-[#57534E] dark:text-[#D6D3D1]">
                  {entry.studentName}
                </span>
                <span className="font-mono-num text-[11px]">
                  {formatTimeShort(entry.createdAt)}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
