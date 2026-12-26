import { FamilyMemberId, RecipeId } from '../types/game';

export const BG_IMAGES = {
  dining: './images/bg/dining.webp',
  counter: './images/bg/counter.webp',
} as const;

export const FAMILY_AVATAR_IMAGES: Record<FamilyMemberId, string> = {
  ba: './images/family/ba.webp',
  me: './images/family/me.webp',
  ba_noi: './images/family/ba_noi.webp',
  em_nho: './images/family/em_nho.webp',
};

export const DISH_IMAGES: Record<RecipeId, string> = {
  trung_chien: './images/dishes/trung_chien.webp',
  rau_muong_xao: './images/dishes/rau_muong_xao.webp',
  canh_cai_ngot: './images/dishes/canh_cai_ngot.webp',
  dau_hu_sot_ca: './images/dishes/dau_hu_sot_ca.webp',
  thit_kho: './images/dishes/thit_kho.webp',
};

export const FAMILY_WISH_QUOTES: Record<FamilyMemberId, string> = {
  ba: 'Ba thích món đậm đà, vàng giòn ăn với cơm nóng là hết sẩy luôn!',
  me: 'Mẹ thích món thanh đạm, rau xanh giòn vừa chín tới cho cả nhà khỏe mạnh.',
  ba_noi: 'Bà nội thích món mềm dễ nhai, ít dầu mỡ và chén canh nóng hổi thơm ngon.',
  em_nho: 'Em không ăn cay đâu nha, đừng rắc tiêu! Em thích trứng chiên với thịt kho trứng cút lắm!',
};
