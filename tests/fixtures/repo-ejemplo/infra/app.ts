import * as lambda from 'aws-cdk-lib/aws-lambda'

export const fn = new lambda.Function(this, 'Fn', {
  runtime: lambda.Runtime.NODEJS_16_X,
})

export const py = new lambda.Function(this, 'Py', {
  runtime: lambda.Runtime.PYTHON_3_8,
})
