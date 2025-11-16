import {
  GraphQLSchema,
  getNamedType,
  isObjectType,
  ValidationContext,
  GraphQLError,
} from 'graphql';
import {
  createComplexityRule,
  simpleEstimator,
  fieldExtensionsEstimator,
} from 'graphql-query-complexity';
import { logger } from './logger';

export interface QueryComplexityConfig {
  maximumComplexity?: number;
  onComplete?: (complexity: number) => void;
  estimators?: any[];
}

export function createQueryComplexityPlugin(
  schema: GraphQLSchema,
  config: QueryComplexityConfig = {}
) {
  const {
    maximumComplexity = 1000,
    onComplete,
    estimators = [
      fieldExtensionsEstimator(),
      simpleEstimator({ defaultComplexity: 1 }),
    ],
  } = config;

  return {
    async requestDidStart() {
      return {
        async didResolveOperation({ request, document }: any) {
          const complexity = getComplexity({
            schema,
            query: document,
            variables: request.variables,
            estimators,
          });

          if (complexity > maximumComplexity) {
            logger.warn(
              `Query complexity (${complexity}) exceeds maximum allowed (${maximumComplexity})`
            );
            throw new GraphQLError(
              `Query is too complex: ${complexity}. Maximum allowed complexity: ${maximumComplexity}`,
              {
                extensions: {
                  code: 'QUERY_TOO_COMPLEX',
                  complexity,
                  maximumComplexity,
                },
              }
            );
          }

          logger.debug(`Query complexity: ${complexity}`);

          if (onComplete) {
            onComplete(complexity);
          }
        },
      };
    },
  };
}

// Helper function to calculate complexity
function getComplexity(options: {
  schema: GraphQLSchema;
  query: any;
  variables?: Record<string, any>;
  estimators: any[];
}): number {
  const { schema, query, variables, estimators } = options;

  const typeInfo = new (require('graphql').TypeInfo)(schema);
  let complexity = 0;

  const visitor = {
    Field(node: any, key: any, parent: any, path: any, ancestors: any[]) {
      const fieldDef = typeInfo.getFieldDef();
      if (!fieldDef) return;

      const parentType = typeInfo.getParentType();
      if (!parentType) return;

      let fieldComplexity = 1;

      // Apply estimators
      for (const estimator of estimators) {
        const estimate = estimator({
          node,
          type: getNamedType(fieldDef.type),
          args: node.arguments || [],
          childComplexity: 0,
        });

        if (typeof estimate === 'number') {
          fieldComplexity = estimate;
          break;
        }
      }

      complexity += fieldComplexity;
    },
  };

  const { visit, visitWithTypeInfo } = require('graphql');
  visit(query, visitWithTypeInfo(typeInfo, visitor));

  return complexity;
}

// Validation rule for query complexity
export function createComplexityValidationRule(
  schema: GraphQLSchema,
  maximumComplexity: number = 1000
) {
  return createComplexityRule({
    maximumComplexity,
    estimators: [
      fieldExtensionsEstimator(),
      simpleEstimator({ defaultComplexity: 1 }),
    ],
    onComplete: (complexity: number) => {
      logger.debug(`Query complexity: ${complexity}`);
    },
  });
}
