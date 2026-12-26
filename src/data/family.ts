import {
  BadgeDefinition,
  DishScore,
  FamilyMemberId,
  FamilyMemberProfile,
  FamilyReview,
  RecipeId,
} from '../types/game';
import { RECIPE_MAP } from './recipes';

export const FAMILY_MEMBERS: FamilyMemberProfile[] = [
  {
    id: 'ba',
    name: 'Ba',
    roleLabel: 'Thích đậm đà, vàng giòn',
    preferenceSummary: 'Món đậm đà, vàng giòn',
    preferenceIcons: ['🍖', '✨'],
    wishVoiceId: 'family_ba_wish',
    shirtColor: '#4B7B9A',
    hairColor: '#3C2A21',
    accentColor: '#E59F3C',
  },
  {
    id: 'me',
    name: 'Mẹ',
    roleLabel: 'Thích thanh đạm, rau xanh',
    preferenceSummary: 'Thanh đạm, rau xanh giòn',
    preferenceIcons: ['🥬', '💚'],
    wishVoiceId: 'family_me_wish',
    shirtColor: '#72A276',
    hairColor: '#4A3123',
    accentColor: '#5DA686',
  },
  {
    id: 'ba_noi',
    name: 'Bà Nội',
    roleLabel: 'Thích mềm, canh nóng hổi',
    preferenceSummary: 'Mềm dễ nhai, ít dầu, canh nóng',
    preferenceIcons: ['🍲', '🌿'],
    wishVoiceId: 'family_ba_noi_wish',
    shirtColor: '#B37A68',
    hairColor: '#CBD2D6',
    accentColor: '#C87D55',
  },
  {
    id: 'em_nho',
    name: 'Em Nhỏ',
    roleLabel: 'Không ăn cay!',
    preferenceSummary: 'Không tiêu/ớt, mê trứng & thịt kho',
    preferenceIcons: ['🚫🌶️', '🍳'],
    wishVoiceId: 'family_em_nho_wish',
    shirtColor: '#E79A4A',
    hairColor: '#362319',
    accentColor: '#E06D53',
  },
];

export const BADGES: BadgeDefinition[] = [
  {
    id: 'fire_master',
    title: 'Vua Canh Lửa',
    description: 'Nấu món ăn đạt Độ Chín Chuẩn trên 85 điểm!',
    color: '#E06D44',
    emoji: '🔥',
  },
  {
    id: 'deft_hands',
    title: 'Bàn Tay Khéo Léo',
    description: 'Thái cắt nguyên liệu đều tăm tắp trên 85 điểm!',
    color: '#D99B26',
    emoji: '✨',
  },
  {
    id: 'safe_chef',
    title: 'Đầu Bếp An Toàn',
    description: 'Rửa sạch nguyên liệu và nhớ Tắt Bếp an toàn!',
    color: '#4B9B63',
    emoji: '🛡️',
  },
  {
    id: 'family_feast',
    title: 'Mâm Cơm Sum Vầy',
    description: 'Hoàn thành trọn vẹn Mâm Cơm Gia Đình 3 món!',
    color: '#8D5B9E',
    emoji: '🍚',
  },
];

export function buildFamilyReviews(scores: DishScore[]): FamilyReview[] {
  const avgDoneness = scores.reduce((s, d) => s + d.donenessScore, 0) / scores.length;
  const avgSeason = scores.reduce((s, d) => s + d.seasoningScore, 0) / scores.length;
  const anySpicy = scores.some((d) => d.addedPepper);
  const anyOvercooked = scores.some((d) => d.overcooked);
  const anySalty = scores.some((d) => d.tasteBalance === 'salty');
  const anyBland = scores.some((d) => d.tasteBalance === 'bland');
  const anyUnskimmed = scores.some((d) => d.unskimmedSoup);
  const anyForgotStove = scores.some((d) => d.forgotStoveOff);
  const cookedIds = new Set<RecipeId>(scores.map((d) => d.recipeId));
  const hasSoup = cookedIds.has('canh_cai_ngot');
  const hasGreens = cookedIds.has('rau_muong_xao') || cookedIds.has('canh_cai_ngot') || cookedIds.has('dau_hu_sot_ca');
  const hasKidFav = cookedIds.has('trung_chien') || cookedIds.has('thit_kho');

  const reviews: FamilyReview[] = [];

  // Ba
  if (anyOvercooked) {
    reviews.push({
      memberId: 'ba',
      expression: 'grimace_cute',
      comment: 'Món hơi sém chút xíu do lửa lớn, lần sau con hạ lửa sớm hơn là vàng giòn đúng ý Ba luôn!',
    });
  } else if (anySalty) {
    reviews.push({
      memberId: 'ba',
      expression: 'proud_nod',
      comment: 'Đậm đà quá trời! Lần sau bớt chút nước mắm cho Mẹ với Bà Nội ăn vừa miệng nha con.',
    });
  } else if (avgDoneness >= 80 && avgSeason >= 80) {
    reviews.push({
      memberId: 'ba',
      expression: 'delighted',
      comment: 'Ngon hết sẩy con ơi! Chín vàng ươm, ăn với cơm nóng là Ba làm liền hai chén luôn!',
    });
  } else {
    reviews.push({
      memberId: 'ba',
      expression: 'proud_nod',
      comment: `Món ${RECIPE_MAP[scores[0].recipeId].shortName} thơm ngon lắm, con cố gắng thêm chút là đạt chuẩn đầu bếp Ba mê!`,
    });
  }

  // Mẹ
  if (anyForgotStove) {
    reviews.push({
      memberId: 'me',
      expression: 'proud_nod',
      comment: 'Món ngon lắm nhưng con nhớ luôn bấm Tắt Bếp sau khi nấu xong cho an toàn nha con yêu!',
    });
  } else if (anyBland) {
    reviews.push({
      memberId: 'me',
      expression: 'proud_nod',
      comment: 'Thanh nhẹ dễ ăn nè, nếu con đong đủ số muỗng gia vị hơn chút thì tròn vị tuyệt vời.',
    });
  } else if (hasGreens && avgDoneness >= 75) {
    reviews.push({
      memberId: 'me',
      expression: 'delighted',
      comment: 'Rau xanh tươi vừa chín tới, con nêm thanh đạm rất hợp ý Mẹ. Giỏi quá chừng!',
    });
  } else {
    reviews.push({
      memberId: 'me',
      expression: 'delighted',
      comment: 'Con rửa nguyên liệu sạch bóng và nấu gọn gàng lắm, Mẹ tự hào về con lắm luôn!',
    });
  }

  // Bà Nội
  if (hasSoup && anyUnskimmed) {
    reviews.push({
      memberId: 'ba_noi',
      expression: 'proud_nod',
      comment: 'Canh ngọt thanh nhưng lần sau con nhớ vớt bọt kỹ thêm chút nữa cho nước canh trong nha!',
    });
  } else if (hasSoup && !anyUnskimmed) {
    reviews.push({
      memberId: 'ba_noi',
      expression: 'delighted',
      comment: 'Ôi tô canh nóng hổi trong veo, rau cải mềm ngọt, cháu Nội giỏi hết chỗ chê!',
    });
  } else if (anySalty) {
    reviews.push({
      memberId: 'ba_noi',
      expression: 'grimace_cute',
      comment: 'Hơi mặn một xíu nè con, lần sau giảm nửa muỗng gia vị là Bà Nội khen nức nở.',
    });
  } else {
    reviews.push({
      memberId: 'ba_noi',
      expression: 'delighted',
      comment: 'Thức ăn mềm thơm vừa miệng lắm, bữa cơm hôm nay ấm áp quá con ơi!',
    });
  }

  // Em Nhỏ
  if (anySpicy) {
    reviews.push({
      memberId: 'em_nho',
      expression: 'grimace_cute',
      comment: 'Ái cha, hơi cay nhẹ rồi! Em không ăn tiêu đâu, lần sau đừng rắc tiêu nha anh/chị!',
    });
  } else if (hasKidFav && avgDoneness >= 75) {
    reviews.push({
      memberId: 'em_nho',
      expression: 'delighted',
      comment: 'Oa ngon quá trời! Không cay xíu nào luôn, em thích món này nhất nhà!',
    });
  } else {
    reviews.push({
      memberId: 'em_nho',
      expression: 'delighted',
      comment: 'Cảm ơn đầu bếp nhí không rắc tiêu cay! Em ăn hết veo luôn nè!',
    });
  }

  return reviews;
}

export function getMemberById(id: FamilyMemberId): FamilyMemberProfile {
  return FAMILY_MEMBERS.find((m) => m.id === id) ?? FAMILY_MEMBERS[0];
}
