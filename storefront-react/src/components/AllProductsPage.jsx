import { useState, useMemo } from 'react';
import { subscribeNewsletter } from '../services/api';

/* ─── Extended product catalogue (24 items matching reference design) ─── */
export const ALL_PRODUCTS = [
  // 1. Garam Masala (Spices)
  {
    id: 'garam-masala',
    name: 'Homemade Garam Masala',
    category: 'Spices',
    size: '100g Jar',
    price: 240,
    rating: 5.0,
    reviews: 148,
    badge1: 'HERITAGE SPECIAL',
    badge2: 'STONE GROUND',
    badge1Theme: 'yellow',
    desc: 'Slow roasted whole spices stone ground with zero preservatives or artificial dyes.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuD4UvDZT78mlUU0Sol96B2aeT6210gJfT3Aet6g70cDVkr8KVMyZXfs81lh6Mb2SRQE1YGmU__tW-EH07VVH6Ja4StpDAEhehhHTE6gtGJej1rbOMdkvR8H7xYkjy9JKMtkH0S_0oz9go94Lg-O6dDUmfLFGLEecEnZ08UTCPvm90nIqXl65FCDqEeY281WbMLx_nOXU_nWJMMSeKBQGDAagt77oyKusYZSqW8ZyLXmt-lKymyFjJBB',
  },
  // 2. Lakadong Turmeric (Spices)
  {
    id: 'turmeric-lakadong',
    name: 'Lakadong Turmeric Powder',
    category: 'Spices',
    size: '200g Jar',
    price: 195,
    rating: 4.8,
    reviews: 203,
    badge1: 'CURCUMIN 7.5%',
    badge2: null,
    badge1Theme: 'green',
    desc: 'High-curcumin Lakadong turmeric from Meghalaya, cold-ground to preserve potency.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBfAIcFn9R926sDPqD-LV2w91b1pnyWVgG9Kduzp2vHf0Xlnx_bBu3g6XrUMlxdy5kWpFt-2ZP3wjJqJ4Sg9E7n9UM05sjCmVfkOTrTvuq5qkipjVL-OMU-Z8g2_TIQREhpG9JZ2wxWV8hj8vzmdzuz1Z24xiNF1TS7KKheUctvSvw4vuatFFDEsNGpgARX1VMj8JGEY3MrLWOuyAoQPudzCAnAI3Rqbw4qg4hYgyToCdR3SL5rr-aA',
  },
  // 3. Foxtail Millet (Millets)
  {
    id: 'foxtail-millet',
    name: 'Native Foxtail Millet',
    category: 'Millets',
    size: '1 kg Cloth Bag',
    price: 195,
    rating: 4.9,
    reviews: 112,
    badge1: 'UNPOLISHED',
    badge2: 'HIGH FIBER',
    badge1Theme: 'green',
    desc: '100% unpolished heirloom grains rich in natural fiber and micronutrients.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBTf2irEok9-hCXx8rV_gO7ez-NSVcSBOexoJd3mnlJUGrghfe4EFJMDSHYUbOyC4qQdZYGgjyNT1fHlaBCXcC7t6B6kmOWMuFPlKMilaOrWiaFk2FVSJSBSoyHA2IU1kgdL_J5KQ-AR8uiOryVL-Uz5tuP1re7gtpuUm6AU63YxnZ1LHhPS1FHW1W7kFNrqgyzoqS0ge7Bj9naxNxrE7rSs3hil_CxP_dmBMivm-XNObIMIQ4LMGqP-c737Yd7zws5Aw',
  },
  // 4. Stone-Chakki Multi-Millet Flour (Flours)
  {
    id: 'millet-flour',
    name: 'Stone-Chakki Multi-Millet Flour',
    category: 'Flours',
    size: '2 kg Pouch',
    price: 280,
    rating: 5.0,
    reviews: 214,
    badge1: 'DIABETIC FRIENDLY',
    badge2: 'STONE CHAKKI',
    badge1Theme: 'peach',
    desc: 'Slow stone-milled ragi, jowar, bajra & ancient wheat. No maida, zero bleach.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCFYOaom3q803eStNq1mIssez4o3WdRixKopmCkQ6AK5Atjcwp50583e9xGb730v0jkKmHZgnAJdjAVY2aDqdWTyQibArRpL0uc8Z58Q7acOwcKtqM3goai2Q6DyMsBMvUsYmj8dlf43xLliKO7jUlU-Rtuuu4A-EjKlOHwLyhNxhQwQ9Ndh3F2tSRBuVHm4k91jE0jDavPVv1Rc-MMFgS50bG-UwqV58ZfjOcMZoaYU9lPDdtySbnz',
  },
  // 5. Roasted Methi Mathri (Roasted Namkeen)
  {
    id: 'methi-mathri',
    name: 'Roasted Methi Mathri',
    category: 'Roasted Namkeen',
    size: '250g Box',
    price: 195,
    rating: 4.8,
    reviews: 88,
    badge1: '100% BAKED • 0% FRYING',
    badge2: null,
    badge1Theme: 'green',
    desc: 'Slow-roasted with whole-wheat flour, dried hill fenugreek, and crushed black pepper.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA6ygSpGlo17O_ySgJPiOh3uHtg7c3x7FQ70gffof708q9PkBkVpfTjYaqHylW3LcTS7QdmgG3jkbuelxivaf8l3m08dkQzghVK1kjcmj27EiWuviiarm5QUmTayWs6IqK-KOi-ZPrgHFpOKS6IamOj36kULxQYTpwPslegvTrvphmFvYUn7au4yOqIzCFInfuRorY_DbX_bz6wOA72mU5npCgrlCvIT1UhzllpfRqfiJ6_UHgY34LM',
  },
  // 6. Slow-Roasted Spiced Makhana (Roasted Namkeen)
  {
    id: 'spiced-makhana',
    name: 'Slow-Roasted Spiced Makhana',
    category: 'Roasted Namkeen',
    size: '120g Pouch',
    price: 240,
    rating: 4.7,
    reviews: 115,
    badge1: 'PUDINA & ROCK SALT',
    badge2: null,
    badge1Theme: 'yellow',
    desc: 'Jumbo Bihar lotus seeds tossed with sun-dried mint and Himalayan rock salt.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA6ygSpGlo17O_ySgJPiOh3uHtg7c3x7FQ70gffof708q9PkBkVpfTjYaqHylW3LcTS7QdmgG3jkbuelxivaf8l3m08dkQzghVK1kjcmj27EiWuviiarm5QUmTayWs6IqK-KOi-ZPrgHFpOKS6IamOj36kULxQYTpwPslegvTrvphmFvYUn7au4yOqIzCFInfuRorY_DbX_bz6wOA72mU5npCgrlCvIT1UhzllpfRqfiJ6_UHgY34LM',
  },
  // 7. Stone-Chakki Ragi Flour (Flours)
  {
    id: 'ragi-flour',
    name: 'Stone-Chakki Ragi Flour',
    category: 'Flours',
    size: '1 kg Pouch',
    price: 175,
    rating: 4.9,
    reviews: 77,
    badge1: 'IRON & CALCIUM RICH',
    badge2: null,
    badge1Theme: 'peach',
    desc: 'Naturally sprouted Karnataka finger millet, slowly pulverised on cold-stone chakki.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCFYOaom3q803eStNq1mIssez4o3WdRixKopmCkQ6AK5Atjcwp50583e9xGb730v0jkKmHZgnAJdjAVY2aDqdWTyQibArRpL0uc8Z58Q7acOwcKtqM3goai2Q6DyMsBMvUsYmj8dlf43xLliKO7jUlU-Rtuuu4A-EjKlOHwLyhNxhQwQ9Ndh3F2tSRBuVHm4k91jE0jDavPVv1Rc-MMFgS50bG-UwqV58ZfjOcMZoaYU9lPDdtySbnz',
  },
  // 8. Kashmiri Kahwa Tea Infusion (Spices)
  {
    id: 'kashmiri-kahwa',
    name: 'Kashmiri Kahwa Tea Infusion',
    category: 'Spices',
    size: '100g Tin',
    price: 450,
    rating: 5.0,
    reviews: 53,
    badge1: 'WITH SAFFRON',
    badge2: null,
    badge1Theme: 'green',
    desc: 'Valley green leaves blended with crushed cardamom, sweet cinnamon, and authentic saffron strands.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDShuENREWs3FTnIa3qB08-JGrqul3yWoJzQ-_fxWySlsI7C2PM3_u6LtrNrTEmeTW2PJhT-xRpIsKSuLQjaZjgbDvX58CwILGdhdTHISR8UZo1bfERrc92Ri0V8WVhJdTWdv8RzNJbIgvIrP0KX2-ZDtt5SFToXGNHd2pKZXdUsGM1tf7rv9QvjGj6dYF8WJJATgvgt8oTZMZfMjiNxovq_7COveOSmzYmz8qzvy83L7HVutoC4P7S1wl0PWa280-sgg',
  },
  // 9. Mountain Barnyard Millet (Millets)
  {
    id: 'barnyard-millet',
    name: 'Mountain Barnyard Millet',
    category: 'Millets',
    size: '1 kg Cloth Bag',
    price: 195,
    rating: 4.9,
    reviews: 84,
    badge1: 'FASTING HEIRLOOM',
    badge2: null,
    badge1Theme: 'cream',
    desc: 'Grown in Uttarakhand terraced farms. Low glycemic index, unpolished grain.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBTf2irEok9-hCXx8rV_gO7ez-NSVcSBOexoJd3mnlJUGrghfe4EFJMDSHYUbOyC4qQdZYGgjyNT1fHlaBCXcC7t6B6kmOWMuFPlKMilaOrWiaFk2FVSJSBSoyHA2IU1kgdL_J5KQ-AR8uiOryVL-Uz5tuP1re7gtpuUm6AU63YxnZ1LHhPS1FHW1W7kFNrqgyzoqS0ge7Bj9naxNxrE7rSs3hil_CxP_dmBMivm-XNObIMIQ4LMGqP-c737Yd7zws5Aw',
  },
  // 10. Roasted Multigrain Chivda (Roasted Namkeen)
  {
    id: 'multigrain-chivda',
    name: 'Roasted Multigrain Chivda',
    category: 'Roasted Namkeen',
    size: '200g Pouch',
    price: 185,
    rating: 4.6,
    reviews: 72,
    badge1: 'ZERO OIL',
    badge2: null,
    badge1Theme: 'green',
    desc: 'Crisped poha, roasted jowar puffs, and crunchy curry leaves gently seasoned.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA6ygSpGlo17O_ySgJPiOh3uHtg7c3x7FQ70gffof708q9PkBkVpfTjYaqHylW3LcTS7QdmgG3jkbuelxivaf8l3m08dkQzghVK1kjcmj27EiWuviiarm5QUmTayWs6IqK-KOi-ZPrgHFpOKS6IamOj36kULxQYTpwPslegvTrvphmFvYUn7au4yOqIzCFInfuRorY_DbX_bz6wOA72mU5npCgrlCvIT1UhzllpfRqfiJ6_UHgY34LM',
  },
  // 11. Wood-Pressed Mustard Oil (Specialty / Heritage Oils)
  {
    id: 'mustard-oil',
    name: 'Wood-Pressed Mustard Oil',
    category: 'Flours',
    displayCategory: 'Heritage Oils',
    size: '1 Litre Glass Bottle',
    price: 280,
    rating: 4.9,
    reviews: 97,
    badge1: 'WOOD PRESSED',
    badge2: null,
    badge1Theme: 'yellow',
    desc: 'Extracted slowly in traditional wooden kolhu without heat. Pungent, pure, and unrefined.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCFYOaom3q803eStNq1mIssez4o3WdRixKopmCkQ6AK5Atjcwp50583e9xGb730v0jkKmHZgnAJdjAVY2aDqdWTyQibArRpL0uc8Z58Q7acOwcKtqM3goai2Q6DyMsBMvUsYmj8dlf43xLliKO7jUlU-Rtuuu4A-EjKlOHwLyhNxhQwQ9Ndh3F2tSRBuVHm4k91jE0jDavPVv1Rc-MMFgS50bG-UwqV58ZfjOcMZoaYU9lPDdtySbnz',
  },
  // 12. Stone-Ground Sambar Masala (Spices)
  {
    id: 'sambar-masala',
    name: 'Stone-Ground Sambar Masala',
    category: 'Spices',
    size: '150g Jar',
    price: 210,
    rating: 4.9,
    reviews: 91,
    badge1: 'BYADAGI CHILLIES',
    badge2: null,
    badge1Theme: 'peach',
    desc: 'Made with whole Byadagi chillies, roasted chana dal, and curry leaves.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBW9iNVh60iu5qxJw4wr0ofZzgr8lxz7R1l-A_kiJANvx_8SsGN4TPwMWcpzBy3t1EEhV_acwZEdMg9_8ybjhXhkvo54N-K4SLqziaYWKtK2CxTvY6MggA0qK0Py4t1U7tE5Fnn1Fn5frA7DGTGO2eTWSBy-UGcv8a8to61AYd4rClVRB79udTN8CvD7Mun2zz6LqgbbKTfq5dLYuR8qw8teBSMbbjMMYHqeH00-5CV4uFoPiCw5E4l',
  },

  // Items 13 to 24 (loaded on "Load More")
  {
    id: 'coriander-powder',
    name: 'Sun-Dried Coriander Powder',
    category: 'Spices',
    size: '200g Jar',
    price: 160,
    rating: 4.7,
    reviews: 67,
    badge1: 'SINGLE ORIGIN',
    badge2: null,
    badge1Theme: 'yellow',
    desc: 'Rajasthani dhania seeds sun-dried then slow stone ground for maximum aroma retention.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuD4UvDZT78mlUU0Sol96B2aeT6210gJfT3Aet6g70cDVkr8KVMyZXfs81lh6Mb2SRQE1YGmU__tW-EH07VVH6Ja4StpDAEhehhHTE6gtGJej1rbOMdkvR8H7xYkjy9JKMtkH0S_0oz9go94Lg-O6dDUmfLFGLEecEnZ08UTCPvm90nIqXl65FCDqEeY281WbMLx_nOXU_nWJMMSeKBQGDAagt77oyKusYZSqW8ZyLXmt-lKymyFjJBB',
  },
  {
    id: 'mustard-seeds',
    name: 'Heritage Black Mustard Seeds',
    category: 'Spices',
    size: '250g Pouch',
    price: 120,
    rating: 4.6,
    reviews: 44,
    badge1: 'HERITAGE VARIETY',
    badge2: null,
    badge1Theme: 'cream',
    desc: 'Bold, pungent mustard seeds from traditional farms. Perfect for tempering and pickling.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBfAIcFn9R926sDPqD-LV2w91b1pnyWVgG9Kduzp2vHf0Xlnx_bBu3g6XrUMlxdy5kWpFt-2ZP3wjJqJ4Sg9E7n9UM05sjCmVfkOTrTvuq5qkipjVL-OMU-Z8g2_TIQREhpG9JZ2wxWV8hj8vzmdzuz1Z24xiNF1TS7KKheUctvSvw4vuatFFDEsNGpgARX1VMj8JGEY3MrLWOuyAoQPudzCAnAI3Rqbw4qg4hYgyToCdR3SL5rr-aA',
  },
  {
    id: 'chaat-masala',
    name: 'Homemade Chaat Masala',
    category: 'Spices',
    size: '100g Jar',
    price: 140,
    rating: 4.8,
    reviews: 88,
    badge1: 'NO ADDITIVES',
    badge2: null,
    badge1Theme: 'green',
    desc: 'Tangy, punchy chaat masala with amchur and black salt. No anti-caking agents.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDShuENREWs3FTnIa3qB08-JGrqul3yWoJzQ-_fxWySlsI7C2PM3_u6LtrNrTEmeTW2PJhT-xRpIsKSuLQjaZjgbDvX58CwILGdhdTHISR8UZo1bfERrc92Ri0V8WVhJdTWdv8RzNJbIgvIrP0KX2-ZDtt5SFToXGNHd2pKZXdUsGM1tf7rv9QvjGj6dYF8WJJATgvgt8oTZMZfMjiNxovq_7COveOSmzYmz8qzvy83L7HVutoC4P7S1wl0PWa280-sgg',
  },
  {
    id: 'pav-bhaji-masala',
    name: 'Mumbai Pav Bhaji Masala',
    category: 'Spices',
    size: '150g Jar',
    price: 180,
    rating: 4.9,
    reviews: 132,
    badge1: 'STONE GROUND',
    badge2: null,
    badge1Theme: 'peach',
    desc: 'Authentic Mumbai street-style pav bhaji masala, slow stone-ground with 14 whole spices.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBW9iNVh60iu5qxJw4wr0ofZzgr8lxz7R1l-A_kiJANvx_8SsGN4TPwMWcpzBy3t1EEhV_acwZEdMg9_8ybjhXhkvo54N-K4SLqziaYWKtK2CxTvY6MggA0qK0Py4t1U7tE5Fnn1Fn5frA7DGTGO2eTWSBy-UGcv8a8to61AYd4rClVRB79udTN8CvD7Mun2zz6LqgbbKTfq5dLYuR8qw8teBSMbbjMMYHqeH00-5CV4uFoPiCw5E4l',
  },
  {
    id: 'ragi-millet',
    name: 'Red Ragi (Finger Millet)',
    category: 'Millets',
    size: '1 kg Cloth Bag',
    price: 175,
    rating: 4.9,
    reviews: 144,
    badge1: 'CALCIUM RICH',
    badge2: null,
    badge1Theme: 'peach',
    desc: 'Karnataka red ragi, hand-hulled and unpolished. Naturally high in calcium and iron.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBTf2irEok9-hCXx8rV_gO7ez-NSVcSBOexoJd3mnlJUGrghfe4EFJMDSHYUbOyC4qQdZYGgjyNT1fHlaBCXcC7t6B6kmOWMuFPlKMilaOrWiaFk2FVSJSBSoyHA2IU1kgdL_J5KQ-AR8uiOryVL-Uz5tuP1re7gtpuUm6AU63YxnZ1LHhPS1FHW1W7kFNrqgyzoqS0ge7Bj9naxNxrE7rSs3hil_CxP_dmBMivm-XNObIMIQ4LMGqP-c737Yd7zws5Aw',
  },
  {
    id: 'kodo-millet',
    name: 'Heirloom Kodo Millet',
    category: 'Millets',
    size: '500g Cloth Bag',
    price: 160,
    rating: 4.7,
    reviews: 56,
    badge1: 'DIABETIC FRIENDLY',
    badge2: null,
    badge1Theme: 'green',
    desc: 'Ancient rain-fed kodo millet from Madhya Pradesh. Exceptionally low glycemic index.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBTf2irEok9-hCXx8rV_gO7ez-NSVcSBOexoJd3mnlJUGrghfe4EFJMDSHYUbOyC4qQdZYGgjyNT1fHlaBCXcC7t6B6kmOWMuFPlKMilaOrWiaFk2FVSJSBSoyHA2IU1kgdL_J5KQ-AR8uiOryVL-Uz5tuP1re7gtpuUm6AU63YxnZ1LHhPS1FHW1W7kFNrqgyzoqS0ge7Bj9naxNxrE7rSs3hil_CxP_dmBMivm-XNObIMIQ4LMGqP-c737Yd7zws5Aw',
  },
  {
    id: 'little-millet',
    name: 'Little Millet (Samai)',
    category: 'Millets',
    size: '1 kg Cloth Bag',
    price: 185,
    rating: 4.8,
    reviews: 63,
    badge1: 'HIGH PROTEIN',
    badge2: null,
    badge1Theme: 'yellow',
    desc: 'Tiny, nutty little millet from Andhra Pradesh. Perfect for khichdi and upma.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBTf2irEok9-hCXx8rV_gO7ez-NSVcSBOexoJd3mnlJUGrghfe4EFJMDSHYUbOyC4qQdZYGgjyNT1fHlaBCXcC7t6B6kmOWMuFPlKMilaOrWiaFk2FVSJSBSoyHA2IU1kgdL_J5KQ-AR8uiOryVL-Uz5tuP1re7gtpuUm6AU63YxnZ1LHhPS1FHW1W7kFNrqgyzoqS0ge7Bj9naxNxrE7rSs3hil_CxP_dmBMivm-XNObIMIQ4LMGqP-c737Yd7zws5Aw',
  },
  {
    id: 'jowar-flour',
    name: 'Heritage Jowar Flour',
    category: 'Flours',
    size: '1 kg Pouch',
    price: 160,
    rating: 4.7,
    reviews: 55,
    badge1: 'GLUTEN FREE',
    badge2: null,
    badge1Theme: 'green',
    desc: 'White jowar from Marathwada, slow stone-ground. Perfect for bhakri and rotis.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCFYOaom3q803eStNq1mIssez4o3WdRixKopmCkQ6AK5Atjcwp50583e9xGb730v0jkKmHZgnAJdjAVY2aDqdWTyQibArRpL0uc8Z58Q7acOwcKtqM3goai2Q6DyMsBMvUsYmj8dlf43xLliKO7jUlU-Rtuuu4A-EjKlOHwLyhNxhQwQ9Ndh3F2tSRBuVHm4k91jE0jDavPVv1Rc-MMFgS50bG-UwqV58ZfjOcMZoaYU9lPDdtySbnz',
  },
  {
    id: 'bajra-flour',
    name: 'Pearl Millet Bajra Flour',
    category: 'Flours',
    size: '1 kg Pouch',
    price: 155,
    rating: 4.8,
    reviews: 69,
    badge1: 'IRON RICH',
    badge2: null,
    badge1Theme: 'yellow',
    desc: 'Traditional Rajasthani bajra, stone-ground fresh to lock in iron and essential minerals.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCFYOaom3q803eStNq1mIssez4o3WdRixKopmCkQ6AK5Atjcwp50583e9xGb730v0jkKmHZgnAJdjAVY2aDqdWTyQibArRpL0uc8Z58Q7acOwcKtqM3goai2Q6DyMsBMvUsYmj8dlf43xLliKO7jUlU-Rtuuu4A-EjKlOHwLyhNxhQwQ9Ndh3F2tSRBuVHm4k91jE0jDavPVv1Rc-MMFgS50bG-UwqV58ZfjOcMZoaYU9lPDdtySbnz',
  },
  {
    id: 'chickpea-flour',
    name: 'Roasted Chickpea Besan',
    category: 'Flours',
    size: '1 kg Pouch',
    price: 190,
    rating: 4.9,
    reviews: 182,
    badge1: 'HIGH PROTEIN',
    badge2: null,
    badge1Theme: 'cream',
    desc: 'Slow-roasted chana dal ground into fine besan. No yellow dye, no adulterants.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCFYOaom3q803eStNq1mIssez4o3WdRixKopmCkQ6AK5Atjcwp50583e9xGb730v0jkKmHZgnAJdjAVY2aDqdWTyQibArRpL0uc8Z58Q7acOwcKtqM3goai2Q6DyMsBMvUsYmj8dlf43xLliKO7jUlU-Rtuuu4A-EjKlOHwLyhNxhQwQ9Ndh3F2tSRBuVHm4k91jE0jDavPVv1Rc-MMFgS50bG-UwqV58ZfjOcMZoaYU9lPDdtySbnz',
  },
  {
    id: 'ajwain-puri',
    name: 'Ajwain Whole-Wheat Puri',
    category: 'Roasted Namkeen',
    size: '200g Box',
    price: 170,
    rating: 4.5,
    reviews: 49,
    badge1: 'OVEN BAKED',
    badge2: null,
    badge1Theme: 'yellow',
    desc: 'Flaky baked puri with ajwain and black sesame. No refined flour, no oil-fry.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA6ygSpGlo17O_ySgJPiOh3uHtg7c3x7FQ70gffof708q9PkBkVpfTjYaqHylW3LcTS7QdmgG3jkbuelxivaf8l3m08dkQzghVK1kjcmj27EiWuviiarm5QUmTayWs6IqK-KOi-ZPrgHFpOKS6IamOj36kULxQYTpwPslegvTrvphmFvYUn7au4yOqIzCFInfuRorY_DbX_bz6wOA72mU5npCgrlCvIT1UhzllpfRqfiJ6_UHgY34LM',
  },
  {
    id: 'til-chikki',
    name: 'Heritage Til-Jaggery Chikki',
    category: 'Roasted Namkeen',
    size: '150g Box',
    price: 160,
    rating: 4.8,
    reviews: 103,
    badge1: 'JAGGERY SWEETENED',
    badge2: null,
    badge1Theme: 'yellow',
    desc: 'Traditional sesame brittle made with cold-pressed sesame and pure desi jaggery.',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA6ygSpGlo17O_ySgJPiOh3uHtg7c3x7FQ70gffof708q9PkBkVpfTjYaqHylW3LcTS7QdmgG3jkbuelxivaf8l3m08dkQzghVK1kjcmj27EiWuviiarm5QUmTayWs6IqK-KOi-ZPrgHFpOKS6IamOj36kULxQYTpwPslegvTrvphmFvYUn7au4yOqIzCFInfuRorY_DbX_bz6wOA72mU5npCgrlCvIT1UhzllpfRqfiJ6_UHgY34LM',
  },
];

const CATEGORY_COUNTS = {
  'All Products': ALL_PRODUCTS.length, // 24
  Spices: ALL_PRODUCTS.filter((p) => p.category === 'Spices').length, // 8
  Millets: ALL_PRODUCTS.filter((p) => p.category === 'Millets').length, // 5
  Flours: ALL_PRODUCTS.filter((p) => p.category === 'Flours').length, // 6
  'Roasted Namkeen': ALL_PRODUCTS.filter((p) => p.category === 'Roasted Namkeen').length, // 5
};

export const SORT_OPTIONS = [
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'name', label: 'Name: A–Z' },
];

const ITEMS_PER_PAGE = 12;

export default function AllProductsPage({
  onBack,
  addToCart,
  wishlist: externalWishlist,
  onToggleWishlist: externalToggleWishlist,
  onSelectProduct,
}) {
  const [activeTab, setActiveTab] = useState('All Products');
  const [activeCategory, setActiveCategory] = useState('All Products');
  const [sortValue, setSortValue] = useState('price-asc');
  const [sortOpen, setSortOpen] = useState(false);
  const [internalWishlist, setInternalWishlist] = useState(new Set());
  const [shownCount, setShownCount] = useState(ITEMS_PER_PAGE);
  const [activeFilters, setActiveFilters] = useState(new Set());
  const [emailVal, setEmailVal] = useState('');

  const isProductWishlisted = (id) => {
    if (externalWishlist) {
      return Array.isArray(externalWishlist)
        ? externalWishlist.includes(id)
        : externalWishlist.has(id);
    }
    return internalWishlist.has(id);
  };

  const handleToggleWishlist = (id) => {
    if (externalToggleWishlist) {
      externalToggleWishlist(id);
    } else {
      setInternalWishlist((prev) => {
        const next = new Set(prev);
        next.has(id) ? next.delete(id) : next.add(id);
        return next;
      });
    }
  };

  const toggleFilter = (f) => {
    setActiveFilters((prev) => {
      const next = new Set(prev);
      next.has(f) ? next.delete(f) : next.add(f);
      return next;
    });
  };

  const handleSubNavClick = (tabId) => {
    if (tabId === 'Our Promise') {
      setActiveTab('Our Promise');
      const el = document.getElementById('promise-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    setActiveTab(tabId);
    setActiveCategory(tabId);
    setShownCount(ITEMS_PER_PAGE);

    // Scroll slightly down to filter/product area if user is clicking category from top
    const filterEl = document.getElementById('catalog-filter-bar');
    if (filterEl) {
      filterEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCategoryPillClick = (cat) => {
    setActiveCategory(cat);
    setActiveTab(cat);
    setShownCount(ITEMS_PER_PAGE);
  };

  const filtered = useMemo(() => {
    let list = activeCategory === 'All Products'
      ? [...ALL_PRODUCTS]
      : ALL_PRODUCTS.filter((p) => p.category === activeCategory);

    // Filter by tags if any active
    if (activeFilters.size > 0) {
      list = list.filter((p) => {
        if (activeFilters.has('100% Roasted')) {
          const isRoasted =
            p.category === 'Roasted Namkeen' ||
            (p.badge1 && p.badge1.includes('ROASTED')) ||
            (p.badge1 && p.badge1.includes('BAKED'));
          if (!isRoasted) return false;
        }
        if (activeFilters.has('No Palm Oil')) {
          // All products here are zero palm oil
          return true;
        }
        if (activeFilters.has('Preservative Free')) {
          // All our products are preservative free
          return true;
        }
        return true;
      });
    }

    switch (sortValue) {
      case 'price-asc': list.sort((a, b) => a.price - b.price); break;
      case 'price-desc': list.sort((a, b) => b.price - a.price); break;
      case 'name': list.sort((a, b) => a.name.localeCompare(b.name)); break;
      default: list.sort((a, b) => a.price - b.price); break;
    }

    return list;
  }, [activeCategory, sortValue, activeFilters]);

  const visible = filtered.slice(0, shownCount);
  const hasMore = shownCount < filtered.length;

  const currentSortLabel = SORT_OPTIONS.find((o) => o.value === sortValue)?.label;
  const categories = ['All Products', 'Spices', 'Millets', 'Flours', 'Roasted Namkeen'];

  return (
    <div className="bg-[#FFF9F0] text-[#5D4336] font-body-md antialiased min-h-screen">

      {/* ── 1. SECONDARY SUB-NAVIGATION BAR (Centered clean links) ── */}
      <nav className="w-full bg-[#FFF9F0] border-b border-[#EADBCC]">
        <div className="max-w-[1320px] mx-auto px-6 flex items-center justify-center gap-6 sm:gap-10 md:gap-12 h-12 text-[14px] font-medium overflow-x-auto scrollbar-none">
          {[
            { id: 'All Products', label: 'All Products' },
            { id: 'Spices', label: 'Spices' },
            { id: 'Millets', label: 'Millets' },
            { id: 'Flours', label: 'Flours' },
            { id: 'Roasted Namkeen', label: 'Roasted Namkeen' },
            { id: 'Our Promise', label: 'Our Promise' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleSubNavClick(tab.id)}
                className={`h-full flex items-center transition-colors relative whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'text-[#8C5844] font-semibold'
                    : 'text-[#5D4336] hover:text-[#8C5844]'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#8C5844]" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* ── 2. HERO BANNER ─────────────────────────────────────────── */}
      <section
        className="relative w-full overflow-hidden"
        style={{ minHeight: '340px' }}
      >
        {/* Background image with warm authentic spice layout */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url('https://lh3.googleusercontent.com/aida-public/AB6AXuDShuENREWs3FTnIa3qB08-JGrqul3yWoJzQ-_fxWySlsI7C2PM3_u6LtrNrTEmeTW2PJhT-xRpIsKSuLQjaZjgbDvX58CwILGdhdTHISR8UZo1bfERrc92Ri0V8WVhJdTWdv8RzNJbIgvIrP0KX2-ZDtt5SFToXGNHd2pKZXdUsGM1tf7rv9QvjGj6dYF8WJJATgvgt8oTZMZfMjiNxovq_7COveOSmzYmz8qzvy83L7HVutoC4P7S1wl0PWa280-sgg')`,
          }}
        />
        {/* Gradient overlay — warm subtle cream wash */}
        <div className="absolute inset-0" style={{ background: 'rgba(255,249,240,0.76)' }} />

        <div className="relative max-w-[1320px] mx-auto px-6 md:px-14 py-14 md:py-20 flex flex-col items-center text-center gap-5">
          {/* Eyebrow badge with brown seal & checkmark */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#EADBCC] bg-white/90 shadow-xs">
            {/* 12-point rosette seal icon with checkmark */}
            <svg className="w-4 h-4 text-[#5D4336]" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 1L9.2 3.6L5.5 3.1L4.3 6.6L1 8.5L2 12.2L1 15.9L4.3 17.8L5.5 21.3L9.2 20.8L12 23.4L14.8 20.8L18.5 21.3L19.7 17.8L23 15.9L22 12.2L23 8.5L19.7 6.6L18.5 3.1L14.8 3.6L12 1Z" />
              <path d="M10 15.5L6.5 12L7.9 10.6L10 12.7L16.1 6.6L17.5 8L10 15.5Z" fill="#FFF9F0" />
            </svg>
            <span className="font-body-md text-[#5D4336] uppercase tracking-wider text-[11px] font-semibold">
              Made with Care · Inspired by Tradition
            </span>
          </div>

          {/* Headline */}
          <h1 className="font-serif text-[42px] md:text-[54px] text-[#4A3B32] leading-tight tracking-tight font-normal max-w-2xl">
            All Your Kitchen Favourites
          </h1>

          {/* Sub-copy */}
          <p className="font-body-md text-[15px] md:text-[16px] text-[#5D4336]/80 max-w-xl leading-relaxed">
            Explore our homemade masalas, wholesome millets, traditional flours and tasty
            roasted snacks, all inspired by the flavours of home
          </p>

          {/* Trust badges row (No bullets, exact leaf + truck layout) */}
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-14 pt-2 text-[11px] font-semibold text-[#5D4336]/75 uppercase tracking-wider">
            <span className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[17px] text-[#5D4336]/75">eco</span>
              Carefully Chosen Ingredients
            </span>
            <span className="flex items-center gap-2">
              No Palm Oil
            </span>
            <span className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[17px] text-[#5D4336]/75">local_shipping</span>
              Packed Fresh for You
            </span>
          </div>
        </div>
      </section>

      {/* ── 3. FILTERS + SORT BAR ──────────────────────────────────── */}
      <div id="catalog-filter-bar" className="sticky top-[96px] z-30 w-full bg-[#FFF9F0] border-b border-[#EADBCC] shadow-xs">
        <div className="max-w-[1320px] mx-auto px-6 md:px-14 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">

          {/* Category buttons in a single row */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 scrollbar-none flex-nowrap">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => handleCategoryPillClick(cat)}
                className={`px-4 py-2 rounded-[6px] text-[12px] font-semibold tracking-wider transition-all duration-150 whitespace-nowrap cursor-pointer uppercase
                  ${activeCategory === cat
                    ? 'bg-[#4A3B32] text-white shadow-xs'
                    : 'bg-[#F4ECE2] text-[#4A3B32] hover:bg-[#EAE0D4]'
                  }`}
              >
                {cat.toUpperCase()} ({CATEGORY_COUNTS[cat]})
              </button>
            ))}
          </div>

          {/* Right side: 2-line layout (Badges top, Sort By bottom) */}
          <div className="flex flex-col items-start lg:items-end gap-1.5 flex-shrink-0">
            {/* Dietary Filter Pills */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => toggleFilter('100% Roasted')}
                className={`px-3 py-1 text-[11px] font-semibold tracking-wider rounded-[4px] uppercase transition-all cursor-pointer
                  ${activeFilters.has('100% Roasted')
                    ? 'bg-[#2E4A34] text-white'
                    : 'bg-[#E1EDE1] text-[#3D5A42] hover:bg-[#D5E5D5]'
                  }`}
              >
                100% ROASTED
              </button>
              <button
                onClick={() => toggleFilter('No Palm Oil')}
                className={`px-3 py-1 text-[11px] font-semibold tracking-wider rounded-[4px] uppercase transition-all cursor-pointer
                  ${activeFilters.has('No Palm Oil')
                    ? 'bg-[#7A3E2F] text-white'
                    : 'bg-[#F9ECE5] text-[#844A3A] hover:bg-[#F2DFD7]'
                  }`}
              >
                NO PALM OIL
              </button>
              <button
                onClick={() => toggleFilter('Preservative Free')}
                className={`px-3 py-1 text-[11px] font-semibold tracking-wider rounded-[4px] uppercase transition-all cursor-pointer
                  ${activeFilters.has('Preservative Free')
                    ? 'bg-[#6D541B] text-white'
                    : 'bg-[#FAF2DC] text-[#78622A] hover:bg-[#F2E7C8]'
                  }`}
              >
                PRESERVATIVE FREE
              </button>
            </div>

            {/* Sort dropdown row */}
            <div className="flex items-center gap-2 self-start lg:self-end">
              <span className="text-[11px] uppercase tracking-wider text-[#827267] font-semibold">
                SORT BY:
              </span>
              <div className="relative">
                <button
                  onClick={() => setSortOpen((o) => !o)}
                  className="flex items-center gap-2 px-3.5 py-1.5 rounded-[6px] bg-[#F4ECE2] text-[13px] font-medium text-[#4A3B32] hover:bg-[#EAE0D4] transition-colors cursor-pointer"
                >
                  <span>{currentSortLabel}</span>
                  <span className={`material-symbols-outlined text-[16px] transition-transform duration-200 ${sortOpen ? 'rotate-180' : ''}`}>
                    keyboard_arrow_down
                  </span>
                </button>
                {sortOpen && (
                  <div className="absolute right-0 top-full mt-1.5 w-52 bg-[#FFF9F0] border border-[#EADBCC] rounded-lg shadow-lg z-50 py-1.5 overflow-hidden">
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => {
                          setSortValue(opt.value);
                          setSortOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2 text-[13px] transition-colors cursor-pointer ${
                          sortValue === opt.value
                            ? 'bg-[#F4ECE2] text-[#4A3B32] font-semibold'
                            : 'text-[#4A3B32]/80 hover:bg-[#F4ECE2] hover:text-[#4A3B32]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* ── 4. PRODUCT GRID (4 columns) ─────────────────────────── */}
      <div className="max-w-[1320px] mx-auto px-6 md:px-14 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {visible.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={isProductWishlisted(product.id)}
              onToggleWishlist={() => handleToggleWishlist(product.id)}
              onAddToCart={() => addToCart && addToCart(product)}
              onSelectProduct={onSelectProduct}
            />
          ))}
        </div>

        {/* ── 5. LOAD MORE SECTION ────────────────────────────────── */}
        <div className="mt-14 mb-16 text-center space-y-4">
          <p className="text-[13px] text-[#7A6A60]">
            Showing {visible.length} of {filtered.length} artisanal kitchen staples
          </p>
          {hasMore && (
            <button
              onClick={() => setShownCount((c) => Math.min(c + ITEMS_PER_PAGE, filtered.length))}
              className="inline-block border border-[#8B7365] text-[#5D4336] bg-transparent hover:bg-[#F3EBE0] px-8 py-3 rounded-[6px] text-[12px] font-semibold tracking-widest uppercase transition-colors cursor-pointer shadow-2xs"
            >
              LOAD MORE HEIRLOOM BATCHES
            </button>
          )}
        </div>
      </div>

      {/* ── 6. OUR PURE FOOD PROMISE ──────────────────────────────── */}
      <section id="promise-section" className="w-full bg-[#F6EFE6] border-t border-[#EADBCC] py-16">
        <div className="max-w-[1320px] mx-auto px-6 md:px-14">
          <div className="text-center mb-10 space-y-2">
            <h2 className="font-serif text-[32px] md:text-[38px] text-[#4A3B32] font-normal">
              Our Pure Food Promise
            </h2>
            <p className="text-[14px] text-[#6E5A4E]">
              Every pantry item is curated like it was meant for our own children and grandparents.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                title: '100% Roasted',
                desc: 'Zero deep-frying. Roasted slowly with traditional sand, salt, or dry heat methods.',
                bgColor: 'bg-[#F9ECE5]',
                icon: (
                  <svg className="w-5 h-5 text-[#844A3A]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 13h12a3 3 0 0 1 3 3v2H0v-2a3 3 0 0 1 3-3z"/>
                    <path d="M18 16h4"/>
                    <path d="M6 7v3"/>
                    <path d="M10 6v4"/>
                    <path d="M14 7v3"/>
                  </svg>
                ),
              },
              {
                title: 'No Palm Oil',
                desc: 'Never cheap vegetable fats. Only cold-pressed native seed oils or grass-fed ghee.',
                bgColor: 'bg-[#E1EDE1]',
                icon: (
                  <svg className="w-5 h-5 text-[#3D5A42]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/>
                    <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>
                  </svg>
                ),
              },
              {
                title: 'Completely Handmade',
                desc: 'Small-batch stone grinding and hand-sieving to maintain aroma and living nutrients.',
                bgColor: 'bg-[#FAF2DC]',
                icon: (
                  <span className="material-symbols-outlined text-[#78622A] text-[22px]">
                    volunteer_activism
                  </span>
                ),
              },
              {
                title: 'Zero Preservatives',
                desc: 'No artificial enhancers, anticaking chemicals, synthetic colors, or hidden sugars.',
                bgColor: 'bg-[#F9ECE5]',
                icon: (
                  <span className="material-symbols-outlined text-[#844A3A] text-[22px]">
                    verified_user
                  </span>
                ),
              },
            ].map((p) => (
              <div
                key={p.title}
                className="bg-white rounded-[12px] p-6 shadow-xs border border-[#EADBCC]/70 flex flex-col items-center text-center gap-3 hover:shadow-md transition-shadow"
              >
                <div className={`w-11 h-11 rounded-[8px] ${p.bgColor} flex items-center justify-center`}>
                  {p.icon}
                </div>
                <h3 className="font-serif text-[17px] font-semibold text-[#4A3B32]">{p.title}</h3>
                <p className="text-[13px] text-[#6E5A4E] leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 7. NEWSLETTER SECTION ─────────────────────────────────── */}
      <section className="w-full bg-[#FFF9F0] border-t border-[#EADBCC] py-16">
        <div className="max-w-[840px] mx-auto px-6">
          <div className="bg-butter-yellow/60 border border-border-warm rounded-2xl p-8 md:p-12 text-center space-y-4 shadow-xs">
            <div className="flex justify-center">
              <span className="material-symbols-outlined text-terracotta-accent text-[32px]">
                local_cafe
              </span>
            </div>
            <h2 className="font-serif text-[32px] md:text-[38px] text-[#4A3B32] font-normal leading-tight">
              A Little Taste of Home, Delivered
            </h2>
            <p className="text-[14px] md:text-[15px] text-[#6E5A4E] max-w-lg mx-auto leading-relaxed">
              Get new recipes, kitchen tips and updates from Yasha Naturals straight to your inbox.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await subscribeNewsletter(emailVal, 'all_products_page');
                alert(res?.message || 'Thank you for subscribing! Welcome to the Yasha family.');
                setEmailVal('');
              }}
              className="flex flex-col sm:flex-row gap-3 mt-5 max-w-md mx-auto items-center justify-center"
            >
              <input
                type="email"
                required
                value={emailVal}
                onChange={(e) => setEmailVal(e.target.value)}
                placeholder="Enter your email address"
                className="w-full flex-1 bg-white border border-border-warm rounded-lg px-4 py-3 text-[14px] text-cocoa-ink placeholder-cocoa-ink/50 focus:outline-none focus:border-cocoa-ink shadow-2xs"
              />
              <button
                type="submit"
                className="w-full sm:w-auto bg-terracotta-accent hover:bg-[#C07860] active:scale-[0.98] text-white px-6 py-3 rounded-lg text-[14px] font-medium tracking-wide transition-all duration-200 shrink-0 cursor-pointer shadow-xs whitespace-nowrap"
              >
                Join Our Table
              </button>
            </form>
          </div>
        </div>
      </section>

    </div>
  );
}

/* ── Individual product card matching reference ──────────────────── */
export function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onAddToCart,
  onSelectProduct,
}) {
  // Theme badge styling
  const getBadgeThemeClass = (theme) => {
    switch (theme) {
      case 'yellow':
        return 'bg-[#FAF2DC] text-[#78622A]';
      case 'green':
        return 'bg-[#E1EDE1] text-[#2C5B3E]';
      case 'peach':
        return 'bg-[#F9ECE5] text-[#844A3A]';
      case 'cream':
      default:
        return 'bg-[#F4ECE2] text-[#4A3B32]';
    }
  };

  return (
    <article
      onClick={() => onSelectProduct && onSelectProduct(product)}
      className="group bg-white border border-[#EADBCC] rounded-[10px] overflow-hidden flex flex-col hover:shadow-lg transition-all duration-300 cursor-pointer"
    >
      {/* Image container */}
      <div className="relative aspect-square overflow-hidden bg-[#F4ECE2]">
        {/* Badges top-left */}
        <div className="absolute top-2.5 left-2.5 z-10 flex flex-col gap-1 items-start">
          {product.badge1 && (
            <span
              className={`${getBadgeThemeClass(
                product.badge1Theme
              )} text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-[3px] shadow-xs`}
            >
              {product.badge1}
            </span>
          )}
          {product.badge2 && (
            <span className="bg-white/90 text-[#4A3B32] text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-[3px] shadow-xs">
              {product.badge2}
            </span>
          )}
        </div>

        {/* Wishlist button top-right */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist();
          }}
          className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-white/95 shadow-xs flex items-center justify-center transition-colors cursor-pointer ${
            isWishlisted
              ? 'text-[#D99178]'
              : 'text-[#5D4336]/60 hover:text-[#D99178]'
          }`}
          aria-label="Toggle wishlist"
        >
          <span
            className="material-symbols-outlined text-[18px]"
            style={{ fontVariationSettings: isWishlisted ? "'FILL' 1" : "'FILL' 0" }}
          >
            favorite
          </span>
        </button>

        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>

      {/* Card body */}
      <div className="p-4 flex flex-col flex-1 gap-2 bg-[#FAF6F0]">
        {/* Category + Size */}
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold tracking-wider text-[#B45D40] uppercase">
            {product.displayCategory || product.category}
          </span>
          <span className="text-[#7A6A60] text-[11px]">
            {product.size}
          </span>
        </div>

        {/* Product Name */}
        <h3 className="font-serif text-[17px] font-medium text-[#3D2C24] leading-snug line-clamp-1 group-hover:text-[#B45D40] transition-colors">
          {product.name}
        </h3>

        {/* Short description */}
        <p className="text-[12px] text-[#6E5A4E] leading-relaxed line-clamp-2 min-h-[34px]">
          {product.desc}
        </p>

        {/* Price (Rating removed as requested) */}
        <div className="flex items-center justify-between pt-1 mt-auto">
          <span className="font-serif text-[19px] font-semibold text-[#3D2C24]">
            ₹{product.price}
          </span>
        </div>

        {/* Add to Cart full-width coral button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onAddToCart();
          }}
          className="w-full mt-2 flex items-center justify-center gap-2 bg-[#D38B74] hover:bg-[#C07860] active:scale-[0.98] text-white font-medium text-[13px] py-2.5 rounded-[6px] transition-all cursor-pointer shadow-xs"
        >
          <span className="material-symbols-outlined text-[16px]">shopping_bag</span>
          <span>Add to Cart</span>
        </button>
      </div>
    </article>
  );
}
