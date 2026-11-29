import { afterEach, describe, expect, it, vi } from 'vitest'

import { buildVnpayUrl, getVnpayConfig, verifyVnpaySignature, VNPAY_LIVE_URL, VNPAY_SANDBOX_URL } from '@/lib/commerce/vnpay'

describe('VNPay PAY 2.1.0', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it('signs the encoded checkout parameters and uses UTC+7 for the payment window', () => {
    vi.stubEnv('VNPAY_TMN_CODE', 'DEMOV210')
    vi.stubEnv('VNPAY_SECRET', 'fixture-secret')
    vi.stubEnv('VNP_URL', 'https://pay.example/vpcpay.html')
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2021-08-01T08:33:33Z'))

    const url = new URL(buildVnpayUrl({
      orderCode: '5',
      amountVnd: 18060,
      ipAddr: '127.0.0.1',
      returnUrl: 'https://domainmerchant.vn/ReturnUrl',
    })!)

    expect(url.searchParams.get('vnp_CreateDate')).toBe('20210801153333')
    expect(url.searchParams.get('vnp_ExpireDate')).toBe('20210801154833')
    expect(url.searchParams.get('vnp_Amount')).toBe('1806000')
    expect(url.search).toContain('vnp_OrderInfo=Thanh+toan+don+hang+5')
    expect(url.searchParams.get('vnp_SecureHash')).toBe(
      'a03a744f5f46b2fab538eb1c5f721524d850b195b3a88ef4c10158fbaa4a1039c79e52a7943546258f49d4369317adf0457c7d5a23ceb98c144d831dd32b2f13',
    )
  })

  it('verifies the documented Return URL parameters signed with a fixture secret', () => {
    const params = {
      vnp_TmnCode: 'CTTVNP01',
      vnp_Amount: '1000000',
      vnp_BankCode: 'NCB',
      vnp_BankTranNo: 'VNP14226112',
      vnp_CardType: 'ATM',
      vnp_OrderInfo: 'Thanh toan don hang thoi gian: 2023-12-07 17:00:44',
      vnp_PayDate: '20231207170112',
      vnp_ResponseCode: '00',
      vnp_TransactionNo: '14226112',
      vnp_TransactionStatus: '00',
      vnp_TxnRef: '166117',
      vnp_SecureHash: '5888f6ff03154c5692157f0727b64f53f47e78f7c117ce2dee9687a19c0079030400432431c522e7a368c53f106944c2ff160e92214cb97e94d89afcec032504',
    }

    expect(verifyVnpaySignature(params, 'fixture-secret')).toBe(true)
    expect(verifyVnpaySignature({ ...params, vnp_Amount: '2000000' }, 'fixture-secret')).toBe(false)
  })

  it('permits only sandbox in a production-built Vercel Preview', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('VNPAY_TMN_CODE', 'DEMO')
    vi.stubEnv('VNPAY_SECRET', 'fixture-secret')
    vi.stubEnv('VNP_URL', VNPAY_SANDBOX_URL)
    expect(getVnpayConfig()?.paymentUrl).toBe(VNPAY_SANDBOX_URL)
    vi.stubEnv('VNP_URL', VNPAY_LIVE_URL)
    expect(() => getVnpayConfig()).toThrow('Vercel Preview requires the VNPay sandbox gateway.')
  })

  it('rejects the sandbox gateway in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('VNPAY_TMN_CODE', 'DEMO')
    vi.stubEnv('VNPAY_SECRET', 'fixture-secret')
    vi.stubEnv('VNP_URL', VNPAY_SANDBOX_URL)
    expect(() => getVnpayConfig()).toThrow('VNP_URL must point at the live VNPay gateway in production.')
  })
})
