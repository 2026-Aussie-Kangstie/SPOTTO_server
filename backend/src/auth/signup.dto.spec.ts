import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SignupDto } from './signup.dto';

async function passwordErrors(password: string) {
  const dto = plainToInstance(SignupDto, {
    id: 'user1',
    email: 'user@example.com',
    password,
  });
  const errors = await validate(dto);
  return errors.filter((e) => e.property === 'password');
}

describe('SignupDto password', () => {
  it('accepts a valid password', async () => {
    expect(await passwordErrors('Abcdefg!')).toHaveLength(0);
  });

  it.each([
    ['too short', 'Abc!efg'],
    ['too long', 'Aa!' + 'a'.repeat(62)],
    ['no uppercase', 'abcdefg!'],
    ['no lowercase', 'ABCDEFG!'],
    ['no special character', 'Abcdefgh'],
    ['only Korean as the special character', 'Abcdefg한'],
    ['only a space as the special character', 'Abcd efg'],
  ])('rejects a password that is %s', async (_, password) => {
    expect(await passwordErrors(password)).not.toHaveLength(0);
  });
});
