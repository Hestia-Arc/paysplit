import { CreateBeneficiaryUseCase } from './create-beneficiary.use-case';
import type {
  BeneficiaryRepository,
  CreateBeneficiaryInput,
  CreatedBeneficiary,
} from '../ports/beneficiary-repository.port';

describe('CreateBeneficiaryUseCase', () => {
  let useCase: CreateBeneficiaryUseCase;
  let createMock: jest.MockedFunction<BeneficiaryRepository['create']>;

  const validInput: CreateBeneficiaryInput = {
    userId: 'user-123',
    name: 'John Doe',
    bankName: 'Access Bank',
    bankCode: '044',
    accountNumber: '0123456789',
    accountName: 'John Doe',
  };

  const createdBeneficiary: CreatedBeneficiary = {
    id: 'beneficiary-123',
    userId: 'user-123',
    name: 'John Doe',
    bankName: 'Access Bank',
    bankCode: '044',
    accountNumber: '0123456789',
    accountName: 'John Doe',
    status: 'ACTIVE',
  };

  beforeEach(() => {
    createMock = jest.fn();

    const repository: BeneficiaryRepository = {
      create: (input) => createMock(input),
    };

    useCase = new CreateBeneficiaryUseCase(repository);
  });

  it('creates a beneficiary with valid input', async () => {
    createMock.mockResolvedValue(createdBeneficiary);

    const result = await useCase.execute(validInput);

    expect(createMock).toHaveBeenCalledWith(validInput);
    expect(result).toEqual(createdBeneficiary);
  });

  it('trims whitespace from input fields', async () => {
    createMock.mockResolvedValue(createdBeneficiary);

    await useCase.execute({
      ...validInput,
      name: '  John Doe  ',
      bankName: '  Access Bank  ',
      bankCode: ' 044 ',
      accountNumber: ' 0123456789 ',
      accountName: ' John Doe ',
    });

    expect(createMock).toHaveBeenCalledWith(validInput);
  });

  it('rejects an empty user ID', async () => {
    await expect(
      useCase.execute({ ...validInput, userId: '  ' }),
    ).rejects.toThrow('User ID is required');

    expect(createMock).not.toHaveBeenCalled();
  });

  it('rejects an empty beneficiary name', async () => {
    await expect(
      useCase.execute({ ...validInput, name: '  ' }),
    ).rejects.toThrow('Beneficiary name is required');
  });

  it('rejects an empty bank name', async () => {
    await expect(
      useCase.execute({ ...validInput, bankName: '  ' }),
    ).rejects.toThrow('Bank name is required');
  });

  it('rejects an empty bank code', async () => {
    await expect(
      useCase.execute({ ...validInput, bankCode: '  ' }),
    ).rejects.toThrow('Bank code is required');
  });

  it('rejects an empty account number', async () => {
    await expect(
      useCase.execute({ ...validInput, accountNumber: '  ' }),
    ).rejects.toThrow('Account number is required');
  });

  it('converts an empty optional account name to undefined', async () => {
    createMock.mockResolvedValue({
      ...createdBeneficiary,
      accountName: null,
    });

    await useCase.execute({
      ...validInput,
      accountName: '  ',
    });

    expect(createMock).toHaveBeenCalledWith({
      ...validInput,
      accountName: undefined,
    });
  });

  it('propagates repository errors', async () => {
    createMock.mockRejectedValue(new Error('Database connection failed'));

    await expect(useCase.execute(validInput)).rejects.toThrow(
      'Database connection failed',
    );
  });
});
