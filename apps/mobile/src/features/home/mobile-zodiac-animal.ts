import type { ImageSourcePropType } from 'react-native';

const ANIMALS = Object.freeze({
  자: require('../../../../web/assets/zodiac/rat.png'),
  축: require('../../../../web/assets/zodiac/ox.png'),
  인: require('../../../../web/assets/zodiac/tiger.png'),
  묘: require('../../../../web/assets/zodiac/rabbit.png'),
  진: require('../../../../web/assets/zodiac/dragon.png'),
  사: require('../../../../web/assets/zodiac/snake.png'),
  오: require('../../../../web/assets/zodiac/horse.png'),
  미: require('../../../../web/assets/zodiac/goat.png'),
  신: require('../../../../web/assets/zodiac/monkey.png'),
  유: require('../../../../web/assets/zodiac/rooster.png'),
  술: require('../../../../web/assets/zodiac/dog.png'),
  해: require('../../../../web/assets/zodiac/pig.png'),
});

export function resolveMobileZodiacAnimalV1(branch: string): ImageSourcePropType | null {
  return Object.prototype.hasOwnProperty.call(ANIMALS, branch)
    ? ANIMALS[branch as keyof typeof ANIMALS] : null;
}
