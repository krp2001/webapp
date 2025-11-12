const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');
const cfg = require('../config/env');
const logger = require('../config/logger');

class SNSService {
  constructor() {
    this.snsClient = new SNSClient({
      region: cfg.aws.region
    });
    this.topicArn = cfg.aws.snsTopicArn;
  }

  async publishUserVerification(email, verificationToken) {
    try {
      // Skip in test environment
      if (process.env.NODE_ENV === 'test' || !this.topicArn) {
        logger.info('Skipping SNS publish (test/dev mode)', { email });
        return { MessageId: 'mock-message-id' };
      }

      const message = JSON.stringify({
        email: email,
        token: verificationToken,
        timestamp: new Date().toISOString(),
        type: 'email_verification'
      });

      const command = new PublishCommand({
        TopicArn: this.topicArn,
        Message: message,
        Subject: 'Email Verification Required',
        MessageAttributes: {
          email: {
            DataType: 'String',
            StringValue: email
          },
          token: {
            DataType: 'String',
            StringValue: verificationToken
          },
          messageType: {
            DataType: 'String',
            StringValue: 'email_verification'
          }
        }
      });

      const response = await this.snsClient.send(command);
      
      logger.info('SNS message published', {
        messageId: response.MessageId,
        email: email,
        topicArn: this.topicArn
      });

      return response;
    } catch (error) {
      logger.error('SNS publish failed', {
        error: error.message,
        stack: error.stack,
        email: email
      });
      // Don't throw - we don't want user creation to fail if SNS fails
      return null;
    }
  }
}

module.exports = new SNSService();